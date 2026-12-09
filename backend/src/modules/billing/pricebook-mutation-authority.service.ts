import {
  BadRequestException,
  HttpException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
} from '@nestjs/common';
import { BillingTierMode } from '@prisma/client';
import { randomUUID } from 'crypto';
import { performance } from 'perf_hooks';
import { Pool, PoolClient, QueryResultRow } from 'pg';
import { sanitizeBillingAuditPayload } from './domain/billing-command';
import { PriceTierInput, validateTiersNoOverlap } from './billing-calculation.util';
import {
  isDeferredIntegrityPricebookError,
  isPricebookConnectionSafetyError,
  isPricebookDeadlineError,
  isRetryablePricebookError,
  pricebookConflict,
  pricebookMutationOutcomeUnknown,
  tierValidationFailed,
  translatePricebookDatabaseError,
} from './pricebook-mutation.errors';
import { insertOutboxParentPriceVersionGuardReference } from './pricebook-version-guard-reference';

export const PRICEBOOK_MUTATION_BUDGET_MS = 750;
export const PRICEBOOK_MUTATION_CLEANUP_BUDGET_MS = 200;
const MUTATION_BUDGET_MS = PRICEBOOK_MUTATION_BUDGET_MS;
const MUTATION_CLEANUP_BUDGET_MS = PRICEBOOK_MUTATION_CLEANUP_BUDGET_MS;
const MAX_TRANSACTION_ATTEMPTS = 3;
const LOCK_POLL_MS = 10;
const POOL_CONNECTION_CAP_MS = 5_000;

type VersionStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';

interface VersionRow extends QueryResultRow {
  id: string;
  price_book_id: string;
  version_number: number;
  version_label: string | null;
  status: VersionStatus;
  effective_from: Date | null;
  effective_to: Date | null;
  tier_mode: BillingTierMode;
  lock_version: number;
  created_by_user_id: string | null;
  published_by_user_id: string | null;
  published_at: Date | null;
  cancelled_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

interface TierRow extends QueryResultRow {
  id: string;
  price_version_id: string;
  min_vehicles: number;
  max_vehicles: number | null;
  unit_price_cents: number | null;
  sort_order: number;
  created_at: Date;
  updated_at: Date;
}

interface BookRow extends QueryResultRow {
  id: string;
  name: string;
  product_key: string;
  billing_product_id: string | null;
  billing_model: string;
  interval: string;
  currency: string;
  status: string;
  internal_label: string | null;
  is_default: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface PricebookTierMutationInput {
  minVehicles: number;
  maxVehicles?: number | null;
  unitPriceCents?: number | null;
  sortOrder?: number;
}

export interface SaveDraftMutationInput {
  lockVersion: number;
  versionLabel: string;
  effectiveFrom: Date | null;
  tierMode: BillingTierMode;
  tiers: PricebookTierMutationInput[];
}

export interface LegacyDraftPatchInput {
  lockVersion: number;
  versionLabel?: string;
  effectiveFrom?: Date | null;
  tierMode?: BillingTierMode;
}

export interface PublishPriceVersionInput {
  actorUserId?: string;
  effectiveFrom?: Date;
  allowUnpriced?: boolean;
}

export interface CreatePriceBookMutationInput {
  name: string;
  productKey: string;
  billingModel?: string;
  interval?: string;
  currency?: string;
  isDefault?: boolean;
}

export interface PricebookMutationSessionEvidence {
  lockBackendPid: number;
  transactionBackendPid: number;
  attempt: number;
}

function prismaConnectionStringForPg(value: string): string {
  const parsed = new URL(value);
  for (const key of ['schema', 'connection_limit', 'pool_timeout', 'pgbouncer']) {
    parsed.searchParams.delete(key);
  }
  return parsed.toString();
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function asIso(value: Date | null) {
  return value?.toISOString() ?? null;
}

function mapTier(row: TierRow) {
  return {
    id: row.id,
    priceVersionId: row.price_version_id,
    minVehicles: row.min_vehicles,
    maxVehicles: row.max_vehicles,
    unitPriceCents: row.unit_price_cents,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapVersion(row: VersionRow, tiers: TierRow[] = []) {
  return {
    id: row.id,
    priceBookId: row.price_book_id,
    versionNumber: row.version_number,
    versionLabel: row.version_label,
    status: row.status,
    effectiveFrom: row.effective_from,
    effectiveTo: row.effective_to,
    tierMode: row.tier_mode,
    lockVersion: row.lock_version,
    createdByUserId: row.created_by_user_id,
    publishedByUserId: row.published_by_user_id,
    publishedAt: row.published_at,
    cancelledAt: row.cancelled_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    tiers: tiers.map(mapTier),
  };
}

function mapBook(row: BookRow) {
  return {
    id: row.id,
    name: row.name,
    productKey: row.product_key,
    billingProductId: row.billing_product_id,
    billingModel: row.billing_model,
    interval: row.interval,
    currency: row.currency,
    status: row.status,
    internalLabel: row.internal_label,
    isDefault: row.is_default,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

@Injectable()
export class PricebookMutationAuthorityService implements OnModuleDestroy {
  private pool: Pool | null = null;

  async onModuleDestroy() {
    await this.pool?.end();
    this.pool = null;
  }

  /**
   * Routing lookup only. Every authoritative value is re-read and locked later on
   * the dedicated physical session inside the fresh Serializable transaction.
   */
  async routePriceBookIdForVersion(
    priceVersionId: string,
    executionDeadline: number,
  ): Promise<string> {
    const remainingMs = Math.floor(executionDeadline - performance.now());
    if (remainingMs <= 0) {
      throw pricebookConflict(
        'CONCURRENT_PRICE_BOOK_MUTATION',
        'The price-book routing lookup deadline was exhausted.',
      );
    }
    const client = await this.acquirePoolClient(executionDeadline);
    try {
      const queryBudgetMs = Math.floor(executionDeadline - performance.now());
      if (queryBudgetMs <= 0) {
        throw pricebookConflict(
          'CONCURRENT_PRICE_BOOK_MUTATION',
          'The price-book routing lookup deadline was exhausted.',
        );
      }
      await this.setSessionTimeouts(client, queryBudgetMs);
      const result = await client.query<{ price_book_id: string }>(
        'SELECT price_book_id FROM billing_price_versions WHERE id = $1',
        [priceVersionId],
      );
      if (!result.rows[0]) {
        throw new NotFoundException({
          code: 'PRICE_VERSION_NOT_FOUND',
          message: 'Price version not found.',
        });
      }
      return result.rows[0].price_book_id;
    } finally {
      await this.releaseAcquiredPoolClient(client, false);
    }
  }

  async createPriceBook(input: CreatePriceBookMutationInput, actorUserId?: string) {
    const id = randomUUID();
    const executionDeadline = this.beginMutationExecutionBudget();
    return this.withBookMutation(
      id,
      async (client) => {
      const catalogKey = input.productKey.trim().toUpperCase();
      const catalog = await client.query<{ id: string; key: string; status: string }>(
        `SELECT id, key, status::text AS status
         FROM billing_catalog_products
         WHERE key = $1
         FOR KEY SHARE`,
        [catalogKey],
      );
      if (!catalog.rows[0]) {
        throw new BadRequestException({
          code: 'UNKNOWN_CATALOG_PRODUCT',
          message: 'Unknown catalog product key.',
          productKey: input.productKey,
        });
      }
      if (catalog.rows[0].status !== 'ACTIVE') {
        throw new BadRequestException({
          code: 'CATALOG_PRODUCT_NOT_ACTIVE',
          message: 'Price books require an ACTIVE billing catalog product.',
          productKey: input.productKey,
        });
      }
      const currency = (input.currency ?? 'EUR').trim().toUpperCase();
      if (!/^[A-Z]{3}$/.test(currency)) {
        throw new BadRequestException({
          code: 'PRICE_BOOK_CURRENCY_INVALID',
          message: 'currency must be a three-letter ISO 4217 code.',
        });
      }

      if (input.isDefault) {
        await client.query(
          'UPDATE billing_price_books SET is_default = FALSE, updated_at = transaction_timestamp() WHERE is_default = TRUE',
        );
      }

      const inserted = await client.query<BookRow>(
        `INSERT INTO billing_price_books (
           id, name, product_key, billing_product_id, billing_model, interval,
           currency, is_default, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,transaction_timestamp(),transaction_timestamp())
         RETURNING *`,
        [
          id,
          input.name.trim(),
          catalog.rows[0].key,
          catalog.rows[0].id,
          input.billingModel ?? 'PER_CONNECTED_VEHICLE',
          input.interval ?? 'MONTHLY',
          currency,
          input.isDefault ?? false,
        ],
      );
      const book = mapBook(inserted.rows[0]);
      await client.query(
        `INSERT INTO billing_price_book_version_counters (price_book_id, next_version_number)
         VALUES ($1, 1)`,
        [id],
      );
      await this.insertAudit(client, {
        actorUserId,
        action: 'PRICEBOOK_CREATED',
        entityType: 'BillingPriceBook',
        entityId: id,
        after: book,
      });
      return book;
    },
      executionDeadline,
    );
  }

  async createDraftVersion(
    priceBookId: string,
    input: { versionLabel?: string; tierMode?: BillingTierMode; actorUserId?: string },
  ) {
    const executionDeadline = this.beginMutationExecutionBudget();
    return this.withBookMutation(
      priceBookId,
      async (client) => {
      const book = await this.lockBook(client, priceBookId);
      await this.assertActiveCatalogForBook(client, book);
      await this.lockAllVersions(client, priceBookId);
      const versionNumber = await this.allocateNextVersionNumber(client, priceBookId);
      const id = randomUUID();
      const label = (input.versionLabel ?? `v${versionNumber}`).trim();
      if (!label) {
        throw new BadRequestException({
          code: 'PRICE_VERSION_LABEL_REQUIRED',
          message: 'versionLabel must be non-empty after trimming.',
        });
      }

      const inserted = await client.query<VersionRow>(
        `INSERT INTO billing_price_versions (
           id, price_book_id, version_number, version_label, status, tier_mode,
           lock_version, created_by_user_id, created_at, updated_at
         ) VALUES (
           $1,$2,$3,$4,'DRAFT',$5,0,
           (SELECT id FROM users WHERE id = $6),
           transaction_timestamp(),transaction_timestamp()
         )
         RETURNING *`,
        [
          id,
          book.id,
          versionNumber,
          label,
          input.tierMode ?? BillingTierMode.VOLUME,
          input.actorUserId ?? null,
        ],
      );
      const version = mapVersion(inserted.rows[0]);
      await this.insertAudit(client, {
        actorUserId: input.actorUserId,
        action: 'PRICE_VERSION_DRAFT_CREATED',
        entityType: 'BillingPriceVersion',
        entityId: id,
        after: version,
      });
      return version;
    },
      executionDeadline,
    );
  }

  async saveDraftVersion(
    priceVersionId: string,
    input: SaveDraftMutationInput,
    actorUserId?: string,
  ) {
    const executionDeadline = this.beginMutationExecutionBudget();
    const priceBookId = await this.routePriceBookIdForVersion(priceVersionId, executionDeadline);
    return this.withBookMutation(
      priceBookId,
      async (client) => {
      const before = await this.lockVersionContext(client, priceVersionId, priceBookId);
      this.assertEditableDraft(before.version);
      await this.assertRevision(client, before.version, before.tiers, input.lockVersion);
      const label = this.validateVersionLabel(input.versionLabel);
      const tiers = this.validateTiers(input.tiers, before.book.currency);

      await client.query(
        `UPDATE billing_price_versions
         SET version_label = $2,
             effective_from = $3,
             tier_mode = $4,
             lock_version = lock_version + 1,
             updated_at = transaction_timestamp()
         WHERE id = $1`,
        [priceVersionId, label, input.effectiveFrom, input.tierMode],
      );
      await this.assertDraftTierReplacementAllowed(client, before.tiers);
      await client.query('DELETE FROM billing_price_tiers WHERE price_version_id = $1', [
        priceVersionId,
      ]);
      await this.insertTiers(client, priceVersionId, tiers);

      const after = await this.loadVersion(client, priceVersionId, priceBookId);
      await this.insertAudit(client, {
        actorUserId,
        action: 'PRICE_DRAFT_SAVED',
        entityType: 'BillingPriceVersion',
        entityId: priceVersionId,
        before: mapVersion(before.version, before.tiers),
        after: mapVersion(after.version, after.tiers),
        changedFields: ['versionLabel', 'effectiveFrom', 'tierMode', 'tiers', 'lockVersion'],
      });
      return mapVersion(after.version, after.tiers);
    },
      executionDeadline,
    );
  }

  async patchDraftVersionLegacy(
    priceVersionId: string,
    input: LegacyDraftPatchInput,
    actorUserId?: string,
  ) {
    const executionDeadline = this.beginMutationExecutionBudget();
    const priceBookId = await this.routePriceBookIdForVersion(priceVersionId, executionDeadline);
    return this.withBookMutation(
      priceBookId,
      async (client) => {
      const before = await this.lockVersionContext(client, priceVersionId, priceBookId);
      this.assertEditableDraft(before.version);
      await this.assertRevision(client, before.version, before.tiers, input.lockVersion);
      const label = this.validateVersionLabel(
        input.versionLabel ?? before.version.version_label ?? '',
      );

      await client.query(
        `UPDATE billing_price_versions
         SET version_label = $2,
             effective_from = $3,
             tier_mode = $4,
             lock_version = lock_version + 1,
             updated_at = transaction_timestamp()
         WHERE id = $1`,
        [
          priceVersionId,
          label,
          input.effectiveFrom === undefined ? before.version.effective_from : input.effectiveFrom,
          input.tierMode ?? before.version.tier_mode,
        ],
      );
      const after = await this.loadVersion(client, priceVersionId, priceBookId);
      await this.insertAudit(client, {
        actorUserId,
        action: 'PRICE_DRAFT_SAVED',
        entityType: 'BillingPriceVersion',
        entityId: priceVersionId,
        before: mapVersion(before.version, before.tiers),
        after: mapVersion(after.version, after.tiers),
        reason: 'legacy_patch_adapter',
        changedFields: ['versionLabel', 'effectiveFrom', 'tierMode', 'lockVersion'],
      });
      return mapVersion(after.version, after.tiers);
    },
      executionDeadline,
    );
  }

  async replaceDraftTiersLegacy(
    priceVersionId: string,
    lockVersion: number,
    tiersInput: PricebookTierMutationInput[],
    actorUserId?: string,
  ) {
    const executionDeadline = this.beginMutationExecutionBudget();
    const priceBookId = await this.routePriceBookIdForVersion(priceVersionId, executionDeadline);
    return this.withBookMutation(
      priceBookId,
      async (client) => {
      const before = await this.lockVersionContext(client, priceVersionId, priceBookId);
      this.assertEditableDraft(before.version);
      await this.assertRevision(client, before.version, before.tiers, lockVersion);
      const tiers = this.validateTiers(tiersInput, before.book.currency);

      await this.assertDraftTierReplacementAllowed(client, before.tiers);
      await client.query('DELETE FROM billing_price_tiers WHERE price_version_id = $1', [
        priceVersionId,
      ]);
      await this.insertTiers(client, priceVersionId, tiers);
      await client.query(
        `UPDATE billing_price_versions
         SET lock_version = lock_version + 1, updated_at = transaction_timestamp()
         WHERE id = $1`,
        [priceVersionId],
      );
      const after = await this.loadVersion(client, priceVersionId, priceBookId);
      await this.insertAudit(client, {
        actorUserId,
        action: 'PRICE_DRAFT_SAVED',
        entityType: 'BillingPriceVersion',
        entityId: priceVersionId,
        before: mapVersion(before.version, before.tiers),
        after: mapVersion(after.version, after.tiers),
        reason: 'legacy_tiers_adapter',
        changedFields: ['tiers', 'lockVersion'],
      });
      return mapVersion(after.version, after.tiers);
    },
      executionDeadline,
    );
  }

  async duplicatePublishedAsDraft(priceVersionId: string, actorUserId?: string) {
    const executionDeadline = this.beginMutationExecutionBudget();
    const priceBookId = await this.routePriceBookIdForVersion(priceVersionId, executionDeadline);
    return this.withBookMutation(
      priceBookId,
      async (client) => {
      await this.lockBook(client, priceBookId);
      const versions = await this.lockAllVersions(client, priceBookId);
      const source = versions.find((row) => row.id === priceVersionId);
      if (!source) {
        throw new NotFoundException('Price version not found.');
      }
      if (!source.published_at) {
        throw pricebookConflict(
          'PRICE_VERSION_IMMUTABLE',
          'Only an ever-published version can be duplicated as a draft.',
        );
      }
      const sourceTiers = await this.loadTiers(client, source.id);
      const versionNumber = await this.allocateNextVersionNumber(client, priceBookId);
      const duplicateId = randomUUID();
      const duplicateLabel = this.validateVersionLabel(
        source.version_label ?? `v${source.version_number}`,
      );
      const duplicate = await client.query<VersionRow>(
        `INSERT INTO billing_price_versions (
           id, price_book_id, version_number, version_label, status, effective_from,
           effective_to, tier_mode, lock_version, created_by_user_id, published_by_user_id,
           published_at, created_at, updated_at
         ) VALUES (
           $1,$2,$3,$4,'DRAFT',NULL,NULL,$5,0,
           (SELECT id FROM users WHERE id = $6),NULL,NULL,
                   transaction_timestamp(),transaction_timestamp())
         RETURNING *`,
        [
          duplicateId,
          priceBookId,
          versionNumber,
          duplicateLabel,
          source.tier_mode,
          actorUserId ?? null,
        ],
      );
      await this.insertTiers(
        client,
        duplicateId,
        sourceTiers.map((tier) => ({
          minVehicles: tier.min_vehicles,
          maxVehicles: tier.max_vehicles,
          unitPriceCents: tier.unit_price_cents,
          sortOrder: tier.sort_order,
        })),
      );
      const after = await this.loadVersion(client, duplicateId, priceBookId);
      await this.insertAudit(client, {
        actorUserId,
        action: 'PRICE_VERSION_DUPLICATED_FROM',
        entityType: 'BillingPriceVersion',
        entityId: duplicateId,
        before: { sourceVersionId: source.id },
        after: mapVersion(after.version, after.tiers),
      });
      return mapVersion(duplicate.rows[0], after.tiers);
    },
      executionDeadline,
    );
  }

  async archiveDraftVersion(priceVersionId: string, actorUserId?: string) {
    const executionDeadline = this.beginMutationExecutionBudget();
    const priceBookId = await this.routePriceBookIdForVersion(priceVersionId, executionDeadline);
    return this.withBookMutation(
      priceBookId,
      async (client) => {
      const before = await this.lockVersionContext(client, priceVersionId, priceBookId);
      if (before.version.status === 'ARCHIVED' && !before.version.published_at) {
        return mapVersion(before.version, before.tiers);
      }
      this.assertEditableDraft(before.version);
      const referenceCount = await this.countCommercialReferences(client, priceVersionId);
      if (referenceCount > 0) {
        throw pricebookConflict(
          'PRICE_VERSION_REFERENCED',
          'Referenced draft price versions cannot be archived.',
        );
      }
      const updated = await client.query<VersionRow>(
        `UPDATE billing_price_versions
         SET status = 'ARCHIVED', effective_to = transaction_timestamp(),
             updated_at = transaction_timestamp()
         WHERE id = $1
         RETURNING *`,
        [priceVersionId],
      );
      await this.insertAudit(client, {
        actorUserId,
        action: 'PRICE_VERSION_ARCHIVED',
        entityType: 'BillingPriceVersion',
        entityId: priceVersionId,
        before: mapVersion(before.version, before.tiers),
        after: mapVersion(updated.rows[0], before.tiers),
      });
      return mapVersion(updated.rows[0], before.tiers);
    },
      executionDeadline,
    );
  }

  async deleteDraftVersion(priceVersionId: string, actorUserId?: string) {
    const executionDeadline = this.beginMutationExecutionBudget();
    const priceBookId = await this.routePriceBookIdForVersion(priceVersionId, executionDeadline);
    return this.withBookMutation(
      priceBookId,
      async (client) => {
        const before = await this.lockVersionContext(client, priceVersionId, priceBookId);
        this.assertEditableDraft(before.version);
        const referenceCount = await this.countCommercialReferences(client, priceVersionId);
        if (referenceCount > 0) {
          throw pricebookConflict(
            'PRICE_VERSION_REFERENCED',
            'Referenced draft price versions cannot be deleted.',
          );
        }
        const beforeSnapshot = mapVersion(before.version, before.tiers);
        const deleted = await client.query(
          `DELETE FROM billing_price_versions
           WHERE id = $1
             AND status = 'DRAFT'
             AND published_at IS NULL
           RETURNING id`,
          [priceVersionId],
        );
        if ((deleted.rowCount ?? 0) === 0) {
          throw pricebookConflict(
            'CONCURRENT_PUBLISH',
            'The draft price version is no longer eligible for deletion.',
          );
        }
        await this.insertAudit(client, {
          actorUserId,
          action: 'PRICE_VERSION_DRAFT_DELETED',
          entityType: 'BillingPriceVersion',
          entityId: priceVersionId,
          before: beforeSnapshot,
          after: null,
        });
        return { id: priceVersionId, deleted: true as const };
      },
      executionDeadline,
    );
  }

  async cancelScheduledPriceVersion(priceVersionId: string, actorUserId?: string) {
    const executionDeadline = this.beginMutationExecutionBudget();
    const priceBookId = await this.routePriceBookIdForVersion(priceVersionId, executionDeadline);
    return this.withBookMutation(
      priceBookId,
      async (client) => {
        const now = new Date();
        await this.lockBook(client, priceBookId);
        const versions = await this.lockAllVersions(client, priceBookId);
        const target = versions.find((row) => row.id === priceVersionId);
        if (!target) {
          throw new NotFoundException('Price version not found.');
        }
        if (
          target.status !== 'ACTIVE' ||
          target.published_at == null ||
          target.cancelled_at != null ||
          target.effective_from == null ||
          target.effective_from.getTime() <= now.getTime()
        ) {
          throw pricebookConflict(
            'SCHEDULED_PRICE_CANCELLATION_UNSAFE',
            'Only a sole future published price version may be cancelled.',
          );
        }
        const futurePublished = versions.filter(
          (version) =>
            version.id !== target.id &&
            version.status === 'ACTIVE' &&
            version.published_at != null &&
            version.cancelled_at == null &&
            version.effective_from != null &&
            version.effective_from.getTime() > now.getTime(),
        );
        if (futurePublished.length > 0) {
          throw pricebookConflict(
            'SCHEDULED_PRICE_CANCELLATION_UNSAFE',
            'Cancellation requires exactly one future published version for the price book.',
          );
        }
        const predecessors = versions.filter(
          (version) =>
            version.id !== target.id &&
            version.status === 'ACTIVE' &&
            version.published_at != null &&
            version.cancelled_at == null &&
            version.effective_to != null &&
            target.effective_from != null &&
            version.effective_to.getTime() === target.effective_from.getTime(),
        );
        if (predecessors.length !== 1) {
          throw pricebookConflict(
            'SCHEDULED_PRICE_CANCELLATION_UNSAFE',
            'The scheduled predecessor boundary could not be restored safely.',
          );
        }
        const predecessor = predecessors[0];
        const blockingReferences = await this.countScheduledCancellationBlockingReferences(
          client,
          target.id,
        );
        if (blockingReferences > 0) {
          throw pricebookConflict(
            'SCHEDULED_PRICE_CANCELLATION_UNSAFE',
            'The scheduled price version still carries commercial or durable references.',
          );
        }
        await this.retirePublishOutboxGuardsForScheduledCancellation(client, target.id);
        const tiers = await this.loadTiers(client, target.id);
        const cancelled = await client.query<VersionRow>(
          `UPDATE billing_price_versions
           SET status = 'ARCHIVED',
               cancelled_at = transaction_timestamp(),
               updated_at = transaction_timestamp()
           WHERE id = $1
             AND status = 'ACTIVE'
             AND published_at IS NOT NULL
             AND cancelled_at IS NULL
           RETURNING *`,
          [target.id],
        );
        if (!cancelled.rows[0]) {
          throw pricebookConflict(
            'CONCURRENT_PUBLISH',
            'Another command modified the scheduled price version.',
          );
        }
        const restored = await client.query<VersionRow>(
          `UPDATE billing_price_versions
           SET effective_to = NULL,
               updated_at = transaction_timestamp()
           WHERE id = $1
             AND effective_to = $2
           RETURNING *`,
          [predecessor.id, target.effective_from],
        );
        if (!restored.rows[0]) {
          throw pricebookConflict(
            'SCHEDULED_PRICE_CANCELLATION_UNSAFE',
            'Predecessor effective boundary restoration failed.',
          );
        }
        const after = mapVersion(cancelled.rows[0], tiers);
        await this.assertContinuousWindows(client, priceBookId, now);
        await this.insertAudit(client, {
          actorUserId,
          action: 'PRICE_VERSION_SCHEDULED_CANCELLED',
          entityType: 'BillingPriceVersion',
          entityId: target.id,
          before: mapVersion(target, tiers),
          after,
          changedFields: ['status', 'cancelledAt'],
        });
        return after;
      },
      executionDeadline,
    );
  }

  async publishVersion(priceVersionId: string, input: PublishPriceVersionInput) {
    const executionDeadline = this.beginMutationExecutionBudget();
    const priceBookId = await this.routePriceBookIdForVersion(priceVersionId, executionDeadline);
    return this.withBookMutation(
      priceBookId,
      async (client) => {
      const book = await this.lockBook(client, priceBookId);
      const versions = await this.lockAllVersions(client, priceBookId);
      const target = versions.find((row) => row.id === priceVersionId);
      if (!target) {
        throw new NotFoundException('Price version not found.');
      }
      if (target.status !== 'DRAFT' || target.published_at != null) {
        throw pricebookConflict(
          'CONCURRENT_PUBLISH',
          'The price version is no longer an unpublished draft.',
        );
      }
      this.validateVersionLabel(target.version_label ?? '');
      const tiers = await this.loadTiers(client, target.id);
      if (tiers.length === 0) {
        throw tierValidationFailed(['At least one tier is required.']);
      }
      const validatedTiers = this.validateTiers(
        tiers.map((tier) => ({
          minVehicles: tier.min_vehicles,
          maxVehicles: tier.max_vehicles,
          unitPriceCents: tier.unit_price_cents,
          sortOrder: tier.sort_order,
        })),
        book.currency,
      );
      if (!input.allowUnpriced && validatedTiers.some((tier) => tier.unitPriceCents == null)) {
        throw tierValidationFailed([
          'Every tier requires unitPriceCents unless allowUnpriced is explicitly true.',
        ]);
      }

      const publishedAt = new Date();
      const transitionAt = input.effectiveFrom ?? target.effective_from ?? publishedAt;
      const future = versions
        .filter(
          (version) =>
            version.id !== target.id &&
            version.status === 'ACTIVE' &&
            version.published_at != null &&
            version.cancelled_at == null &&
            version.effective_from != null &&
            version.effective_from.getTime() > publishedAt.getTime(),
        )
        .sort((left, right) => left.effective_from!.getTime() - right.effective_from!.getTime());
      if (future.length > 1) {
        throw pricebookConflict(
          'CONCURRENT_PUBLISH',
          'Existing price history already violates the single-future invariant.',
        );
      }

      const isFuture = transitionAt.getTime() > publishedAt.getTime();
      if (isFuture && future.length > 0) {
        throw pricebookConflict(
          'FUTURE_PRICE_VERSION_ALREADY_EXISTS',
          'A future published price version already exists for this price book.',
        );
      }
      if (!isFuture && future[0] && transitionAt.getTime() >= future[0].effective_from!.getTime()) {
        throw pricebookConflict(
          'FUTURE_PRICE_VERSION_ALREADY_EXISTS',
          'Immediate publication must begin before the existing scheduled successor.',
        );
      }

      const current = versions
        .filter(
          (version) =>
            version.id !== target.id &&
            version.status === 'ACTIVE' &&
            version.published_at != null &&
            version.effective_from != null &&
            version.effective_from.getTime() <= transitionAt.getTime() &&
            (version.effective_to == null ||
              version.effective_to.getTime() > transitionAt.getTime()),
        )
        .sort((left, right) => right.effective_from!.getTime() - left.effective_from!.getTime());
      if (current.length > 1) {
        throw pricebookConflict(
          'CONCURRENT_PUBLISH',
          'Overlapping current price windows prevent publication.',
        );
      }
      const predecessor = current[0];
      if (predecessor && transitionAt.getTime() <= predecessor.effective_from!.getTime()) {
        throw pricebookConflict(
          'CONCURRENT_PUBLISH',
          'Publication would create an invalid or backdated price window.',
        );
      }
      if (
        predecessor?.published_at &&
        transitionAt.getTime() < predecessor.published_at.getTime()
      ) {
        throw pricebookConflict(
          'CONCURRENT_PUBLISH',
          'A backdated successor cannot predate the predecessor publication fact.',
        );
      }

      if (!predecessor && versions.some((version) => version.published_at != null)) {
        throw pricebookConflict(
          'CONCURRENT_PUBLISH',
          'Publication would create an unintended gap in price history.',
        );
      }

      const effectiveTo = !isFuture && future[0] ? future[0].effective_from : null;
      const activated = await client.query<VersionRow>(
        `UPDATE billing_price_versions
         SET status = 'ACTIVE',
             effective_from = $2,
             effective_to = $3,
             published_at = $4,
             published_by_user_id = (SELECT id FROM users WHERE id = $5),
             updated_at = transaction_timestamp()
         WHERE id = $1 AND status = 'DRAFT' AND published_at IS NULL
         RETURNING *`,
        [target.id, transitionAt, effectiveTo, publishedAt, input.actorUserId ?? null],
      );
      if (!activated.rows[0]) {
        throw pricebookConflict(
          'CONCURRENT_PUBLISH',
          'Another publication command won the authoritative row lock.',
        );
      }

      if (predecessor) {
        await client.query(
          `UPDATE billing_price_versions
           SET status = CASE WHEN $3::boolean THEN status ELSE 'ARCHIVED' END,
               effective_to = $2,
               updated_at = transaction_timestamp()
           WHERE id = $1`,
          [predecessor.id, transitionAt, isFuture],
        );
      }

      const published = mapVersion(activated.rows[0], tiers);
      await this.assertContinuousWindows(client, priceBookId, publishedAt);
      await this.insertAudit(client, {
        actorUserId: input.actorUserId,
        action: 'PRICE_VERSION_PUBLISHED',
        entityType: 'BillingPriceVersion',
        entityId: target.id,
        before: mapVersion(target, tiers),
        after: published,
      });
      await this.insertPublishFact(client, {
        priceVersionId: target.id,
        priceBookId,
        transitionAt,
        publishedAt,
      });
      return published;
    },
      executionDeadline,
    );
  }

  async withBookMutation<T>(
    priceBookId: string,
    operation: (client: PoolClient, evidence: PricebookMutationSessionEvidence) => Promise<T>,
    executionDeadline?: number,
  ): Promise<T> {
    const deadline = executionDeadline ?? this.beginMutationExecutionBudget();
    let client: PoolClient | undefined;
    let discardConnection = false;
    let lockOwned = false;
    let releaseProven = false;
    let transactionOpen = false;

    try {
      try {
        client = await this.acquirePoolClient(deadline);
      } catch (error) {
        if (
          performance.now() >= deadline ||
          (error instanceof Error && error.message.includes('timeout exceeded')) ||
          (error instanceof Error && error.message.includes('connect deadline'))
        ) {
          throw pricebookConflict(
            'CONCURRENT_PRICE_BOOK_MUTATION',
            'The price-book mutation connection deadline was exhausted.',
          );
        }
        if (isPricebookConnectionSafetyError(error)) {
          discardConnection = true;
          throw pricebookMutationOutcomeUnknown(
            'The price-book mutation connection could not be established safely.',
          );
        }
        throw error;
      }
      if (performance.now() >= deadline) {
        discardConnection = true;
        throw pricebookConflict(
          'CONCURRENT_PRICE_BOOK_MUTATION',
          'The price-book mutation connection deadline was exhausted.',
        );
      }

      let lockBackendPid = 0;
      while (performance.now() < deadline) {
        try {
          const lock = await this.businessQuery<{ acquired: boolean; backend_pid: number }>(
            client,
            deadline,
            `SELECT pg_try_advisory_lock(hashtext($1)) AS acquired,
                    pg_backend_pid() AS backend_pid`,
            [priceBookId],
          );
          lockBackendPid = lock.rows[0].backend_pid;
          if (lock.rows[0].acquired) {
            lockOwned = true;
            break;
          }
        } catch (error) {
          discardConnection = true;
          if (isPricebookConnectionSafetyError(error)) {
            throw pricebookMutationOutcomeUnknown(
              'Advisory lock acquisition outcome is unknown after a connection fault.',
            );
          }
          if (isPricebookDeadlineError(error) || performance.now() >= deadline) {
            throw pricebookConflict(
              'CONCURRENT_PRICE_BOOK_MUTATION',
              'The price-book mutation lock deadline was exhausted.',
            );
          }
          throw error;
        }
        await sleep(Math.min(LOCK_POLL_MS, Math.max(1, deadline - performance.now())));
      }
      if (!lockOwned) {
        throw pricebookConflict(
          'CONCURRENT_PRICE_BOOK_MUTATION',
          'The price-book mutation lock deadline was exhausted.',
        );
      }

      for (let attempt = 1; attempt <= MAX_TRANSACTION_ATTEMPTS; attempt += 1) {
        if (performance.now() >= deadline) {
          throw pricebookConflict(
            'CONCURRENT_PRICE_BOOK_MUTATION',
            'The total price-book mutation retry budget was exhausted.',
          );
        }
        const activeClient = this.createBusinessClient(client, deadline);
        try {
          await activeClient.query('BEGIN ISOLATION LEVEL SERIALIZABLE');
          transactionOpen = true;
          const pid = await activeClient.query<{ backend_pid: number }>(
            'SELECT pg_backend_pid() AS backend_pid',
          );
          const transactionBackendPid = pid.rows[0].backend_pid;
          if (transactionBackendPid !== lockBackendPid) {
            discardConnection = true;
            throw pricebookMutationOutcomeUnknown(
              'Physical PostgreSQL session pinning could not be proven for this mutation.',
            );
          }

          const result = await operation(activeClient, {
            lockBackendPid,
            transactionBackendPid,
            attempt,
          });
          if (performance.now() >= deadline) {
            throw pricebookConflict(
              'CONCURRENT_PRICE_BOOK_MUTATION',
              'The total price-book mutation retry budget was exhausted.',
            );
          }
          try {
            await activeClient.query('COMMIT');
            transactionOpen = false;
          } catch (commitError) {
            transactionOpen = false;
            const rolledBack = await this.rawCleanupRollback(client);
            if (!rolledBack) {
              discardConnection = true;
              throw pricebookMutationOutcomeUnknown(
                'ROLLBACK could not be proven after an ambiguous COMMIT fault.',
              );
            }
            if (
              isRetryablePricebookError(commitError) &&
              attempt < MAX_TRANSACTION_ATTEMPTS &&
              performance.now() < deadline
            ) {
              await sleep(Math.min(attempt * 5, Math.max(1, deadline - performance.now())));
              continue;
            }
            if (isRetryablePricebookError(commitError)) {
              throw pricebookConflict(
                'CONCURRENT_PRICE_BOOK_MUTATION',
                'The Serializable transaction retry budget was exhausted.',
              );
            }
            if (isDeferredIntegrityPricebookError(commitError)) {
              translatePricebookDatabaseError(commitError);
            }
            if (isPricebookConnectionSafetyError(commitError)) {
              discardConnection = true;
              throw pricebookMutationOutcomeUnknown(
                'COMMIT outcome is unknown; the connection was discarded without returning a definitive rejection.',
              );
            }
            translatePricebookDatabaseError(commitError);
          }
          return result;
        } catch (error) {
          if (transactionOpen) {
            const rolledBack = await this.rawCleanupRollback(client);
            transactionOpen = false;
            if (!rolledBack) {
              discardConnection = true;
              throw pricebookMutationOutcomeUnknown(
                'ROLLBACK could not be proven after a mutation fault.',
              );
            }
          }
          if (error instanceof HttpException && error.getStatus() === 503) {
            throw error;
          }
          if (
            isRetryablePricebookError(error) &&
            attempt < MAX_TRANSACTION_ATTEMPTS &&
            performance.now() < deadline
          ) {
            await sleep(Math.min(attempt * 5, Math.max(1, deadline - performance.now())));
            continue;
          }
          if (isRetryablePricebookError(error)) {
            throw pricebookConflict(
              'CONCURRENT_PRICE_BOOK_MUTATION',
              'The Serializable transaction retry budget was exhausted.',
            );
          }
          if (isPricebookDeadlineError(error)) {
            throw pricebookConflict(
              'CONCURRENT_PRICE_BOOK_MUTATION',
              'The price-book mutation statement or row-lock deadline was exhausted.',
            );
          }
          if (isPricebookConnectionSafetyError(error)) {
            discardConnection = true;
            throw pricebookMutationOutcomeUnknown(
              'Connection integrity was lost during an authoritative mutation statement.',
            );
          }
          translatePricebookDatabaseError(error);
        }
      }
      throw pricebookConflict(
        'CONCURRENT_PRICE_BOOK_MUTATION',
        'The Serializable transaction retry budget was exhausted.',
      );
    } finally {
      if (client) {
        await this.runMutationCleanup(client, priceBookId, {
          transactionOpen,
          lockOwned,
          discardConnection,
          onDiscard: () => {
            discardConnection = true;
          },
          onReleaseProven: (proven) => {
            releaseProven = proven;
          },
        });
        if (discardConnection || (lockOwned && !releaseProven)) {
          discardConnection = true;
        }
        if (!discardConnection) {
          const resetOk = await this.resetSessionTimeouts(client);
          if (!resetOk) {
            discardConnection = true;
          }
        }
        client.release(discardConnection);
      }
    }
  }

  private async assertActiveCatalogForBook(client: PoolClient, book: BookRow) {
    if (!book.billing_product_id) {
      throw new BadRequestException({
        code: 'CATALOG_PRODUCT_REQUIRED',
        message: 'The price book must be bound to a billing catalog product.',
      });
    }
    const catalog = await client.query<{ status: string }>(
      `SELECT status::text AS status
       FROM billing_catalog_products
       WHERE id = $1`,
      [book.billing_product_id],
    );
    if (!catalog.rows[0] || catalog.rows[0].status !== 'ACTIVE') {
      throw new BadRequestException({
        code: 'CATALOG_PRODUCT_NOT_ACTIVE',
        message: 'Draft and publish commands require an ACTIVE billing catalog product.',
        billingProductId: book.billing_product_id,
      });
    }
    if (book.status !== 'ACTIVE') {
      throw new BadRequestException({
        code: 'PRICE_BOOK_NOT_ACTIVE',
        message: 'The parent price book must be ACTIVE.',
      });
    }
  }

  private async assertDraftTierReplacementAllowed(client: PoolClient, tiers: TierRow[]) {
    if (tiers.length === 0) {
      return;
    }
    const tierIds = tiers.map((tier) => tier.id);
    const references = await client.query<{ reference_count: string }>(
      `SELECT (
         (SELECT count(*) FROM billing_subscription_items WHERE price_tier_id = ANY($1::text[])) +
         (SELECT count(*) FROM billing_usage_snapshots WHERE price_tier_id = ANY($1::text[]))
       )::text AS reference_count`,
      [tierIds],
    );
    if (Number(references.rows[0]?.reference_count ?? 0) > 0) {
      throw pricebookConflict(
        'TIER_IDENTITY_REFERENCED',
        'Referenced draft tier identities cannot be replaced or removed.',
      );
    }
  }

  private getPool(): Pool {
    if (!this.pool) {
      const databaseUrl = process.env.DATABASE_URL;
      if (!databaseUrl) {
        throw new Error('DATABASE_URL is required for pricebook mutation authority.');
      }
      // Session advisory locks require one continuous server backend PID for the whole
      // mutation. Transaction-pooling PgBouncer does not provide that even when query
      // parameters are stripped from DATABASE_URL; production must route this pool to a
      // session-compatible PostgreSQL endpoint (direct DB, session pool, or equivalent).
      this.pool = new Pool({
        connectionString: prismaConnectionStringForPg(databaseUrl),
        max: Number.parseInt(process.env.PRICEBOOK_MUTATION_POOL_SIZE ?? '8', 10),
        connectionTimeoutMillis: POOL_CONNECTION_CAP_MS,
        application_name: 'synqdrive-pricebook-mutation-v2',
      });
    }
    return this.pool;
  }

  private beginMutationExecutionBudget(): number {
    return performance.now() + MUTATION_BUDGET_MS;
  }

  private async acquirePoolClient(executionDeadline: number): Promise<PoolClient> {
    const remainingMs = Math.floor(executionDeadline - performance.now());
    if (remainingMs <= 0) {
      throw pricebookConflict(
        'CONCURRENT_PRICE_BOOK_MUTATION',
        'The price-book mutation connection deadline was exhausted.',
      );
    }
    const waitMs = Math.min(remainingMs, POOL_CONNECTION_CAP_MS);
    let timer: NodeJS.Timeout | undefined;
    const connectPromise = this.getPool().connect();
    const raced = Promise.race([
      connectPromise.then((client) => ({ kind: 'client' as const, client })),
      new Promise<{ kind: 'timeout' }>((resolve) => {
        timer = setTimeout(() => resolve({ kind: 'timeout' }), waitMs);
      }),
    ]);
    try {
      const outcome = await raced;
      if (outcome.kind === 'timeout') {
        connectPromise
          .then((client) => this.releaseAcquiredPoolClient(client, true))
          .catch(() => undefined);
        throw pricebookConflict(
          'CONCURRENT_PRICE_BOOK_MUTATION',
          'The price-book mutation connection deadline was exhausted.',
        );
      }
      return outcome.client;
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }

  private async releaseAcquiredPoolClient(client: PoolClient, forceDiscard: boolean): Promise<void> {
    if (forceDiscard) {
      client.release(true);
      return;
    }
    const resetOk = await this.resetSessionTimeouts(client);
    client.release(!resetOk);
  }

  private async setSessionTimeouts(client: PoolClient, remainingMs: number): Promise<void> {
    const timeout = `${Math.max(1, Math.floor(remainingMs))}ms`;
    await client.query(`SET statement_timeout = '${timeout}'; SET lock_timeout = '${timeout}'`);
  }

  private async resetSessionTimeouts(client: PoolClient): Promise<boolean> {
    try {
      await client.query('RESET statement_timeout; RESET lock_timeout;');
      return true;
    } catch {
      return false;
    }
  }

  private async businessQuery<T extends QueryResultRow>(
    client: PoolClient,
    executionDeadline: number,
    text: string,
    values?: unknown[],
  ) {
    const remaining = Math.floor(executionDeadline - performance.now());
    if (remaining <= 0) {
      throw pricebookConflict(
        'CONCURRENT_PRICE_BOOK_MUTATION',
        'The total price-book mutation retry budget was exhausted.',
      );
    }
    await this.setSessionTimeouts(client, remaining);
    return client.query<T>(text, values);
  }

  private createBusinessClient(client: PoolClient, executionDeadline: number): PoolClient {
    return new Proxy(client, {
      get: (target, property, receiver) => {
        if (property !== 'query') {
          return Reflect.get(target, property, receiver);
        }
        return (text: string, values?: unknown[]) =>
          this.businessQuery(target, executionDeadline, text, values);
      },
    }) as PoolClient;
  }

  private async rawCleanupRollback(client: PoolClient): Promise<boolean> {
    return client.query('ROLLBACK').then(
      () => true,
      () => false,
    );
  }

  private async cleanupRollback(client: PoolClient, cleanupDeadline: number): Promise<boolean> {
    try {
      await this.cleanupQuery(client, cleanupDeadline, 'ROLLBACK');
      return true;
    } catch {
      return false;
    }
  }

  private async cleanupQuery(
    client: PoolClient,
    cleanupDeadline: number,
    text: string,
    values?: unknown[],
  ) {
    const remaining = Math.floor(cleanupDeadline - performance.now());
    if (remaining <= 0) {
      throw new Error('cleanup deadline exhausted');
    }
    await this.setSessionTimeouts(client, remaining);
    return client.query(text, values);
  }

  private async runMutationCleanup(
    client: PoolClient,
    priceBookId: string,
    state: {
      transactionOpen: boolean;
      lockOwned: boolean;
      discardConnection: boolean;
      onDiscard: () => void;
      onReleaseProven: (proven: boolean) => void;
    },
  ): Promise<void> {
    const cleanupDeadline = performance.now() + MUTATION_CLEANUP_BUDGET_MS;
    try {
      if (state.transactionOpen) {
        const rolledBack = await this.cleanupRollback(client, cleanupDeadline);
        if (!rolledBack) {
          state.onDiscard();
        }
      }
      if (state.lockOwned && !state.discardConnection) {
        try {
          const unlocked = await this.cleanupQuery(
            client,
            cleanupDeadline,
            'SELECT pg_advisory_unlock(hashtext($1)) AS unlocked',
            [priceBookId],
          );
          state.onReleaseProven(
            (unlocked.rows[0] as { unlocked?: boolean } | undefined)?.unlocked === true,
          );
        } catch {
          state.onReleaseProven(false);
        }
      }
    } catch {
      state.onDiscard();
    }
  }

  private async lockBook(client: PoolClient, priceBookId: string): Promise<BookRow> {
    const result = await client.query<BookRow>(
      'SELECT * FROM billing_price_books WHERE id = $1 FOR UPDATE',
      [priceBookId],
    );
    if (!result.rows[0]) {
      throw new NotFoundException('Price book not found.');
    }
    return result.rows[0];
  }

  private async lockAllVersions(client: PoolClient, priceBookId: string): Promise<VersionRow[]> {
    const result = await client.query<VersionRow>(
      `SELECT * FROM billing_price_versions
       WHERE price_book_id = $1
       ORDER BY id ASC
       FOR UPDATE`,
      [priceBookId],
    );
    return result.rows;
  }

  private async allocateNextVersionNumber(
    client: PoolClient,
    priceBookId: string,
  ): Promise<number> {
    const result = await client.query<{ allocated: number }>(
      `UPDATE billing_price_book_version_counters
       SET next_version_number = next_version_number + 1
       WHERE price_book_id = $1
       RETURNING next_version_number - 1 AS allocated`,
      [priceBookId],
    );
    if (result.rowCount !== 1 || result.rows[0]?.allocated == null) {
      throw pricebookConflict(
        'PRICE_VERSION_COUNTER_NOT_INITIALIZED',
        'Price book version counter is not initialized.',
      );
    }
    return result.rows[0].allocated;
  }

  private async lockVersionContext(
    client: PoolClient,
    priceVersionId: string,
    expectedBookId: string,
  ) {
    const book = await this.lockBook(client, expectedBookId);
    const versions = await this.lockAllVersions(client, expectedBookId);
    const version = versions.find((candidate) => candidate.id === priceVersionId);
    if (!version) {
      throw new NotFoundException('Price version not found.');
    }
    return {
      version,
      tiers: await this.loadTiers(client, priceVersionId),
      book,
    };
  }

  private async loadVersion(client: PoolClient, priceVersionId: string, expectedBookId: string) {
    const version = await client.query<VersionRow>(
      'SELECT * FROM billing_price_versions WHERE id = $1',
      [priceVersionId],
    );
    if (!version.rows[0] || version.rows[0].price_book_id !== expectedBookId) {
      throw new NotFoundException('Price version not found.');
    }
    const book = await client.query<BookRow>('SELECT * FROM billing_price_books WHERE id = $1', [
      expectedBookId,
    ]);
    return {
      version: version.rows[0],
      tiers: await this.loadTiers(client, priceVersionId),
      book: book.rows[0],
    };
  }

  private async loadTiers(client: PoolClient, priceVersionId: string): Promise<TierRow[]> {
    const result = await client.query<TierRow>(
      `SELECT * FROM billing_price_tiers
       WHERE price_version_id = $1
       ORDER BY sort_order ASC, min_vehicles ASC, id ASC
       FOR UPDATE`,
      [priceVersionId],
    );
    return result.rows;
  }

  private assertEditableDraft(version: VersionRow) {
    if (version.status !== 'DRAFT' || version.published_at != null) {
      throw pricebookConflict(
        'PRICE_VERSION_IMMUTABLE',
        'Only never-published DRAFT versions can be mutated.',
      );
    }
  }

  private async assertRevision(
    _client: PoolClient,
    version: VersionRow,
    tiers: TierRow[],
    expectedLockVersion: number,
  ) {
    if (version.lock_version !== expectedLockVersion) {
      throw pricebookConflict(
        'STALE_DRAFT_REVISION',
        'The draft revision is stale. Reload and merge before resubmitting.',
        {
          serverSnapshot: mapVersion(version, tiers),
        },
      );
    }
  }

  private validateVersionLabel(value: string): string {
    const label = value.trim();
    if (!label || label.length > 120) {
      throw new BadRequestException({
        code: 'PRICE_VERSION_LABEL_INVALID',
        message: 'versionLabel must be 1–120 characters after trimming.',
      });
    }
    return label;
  }

  private validateTiers(tiers: PricebookTierMutationInput[], currency: string): PriceTierInput[] {
    const normalized = tiers.map((tier, index) => ({
      minVehicles: tier.minVehicles,
      maxVehicles: tier.maxVehicles ?? null,
      unitPriceCents: tier.unitPriceCents ?? null,
      sortOrder: tier.sortOrder ?? index,
    }));
    const errors = validateTiersNoOverlap(normalized, { currency }).map(
      (error) => `${error.code}: ${error.message}`,
    );
    normalized.forEach((tier, index) => {
      if (!Number.isSafeInteger(tier.minVehicles)) {
        errors.push(`Tier ${index} minVehicles must be a safe integer.`);
      }
      if (tier.maxVehicles != null && !Number.isSafeInteger(tier.maxVehicles)) {
        errors.push(`Tier ${index} maxVehicles must be a safe integer or null.`);
      }
      if (tier.unitPriceCents != null && !Number.isSafeInteger(tier.unitPriceCents)) {
        errors.push(`Tier ${index} unitPriceCents must use integer minor units.`);
      }
      if (!Number.isSafeInteger(tier.sortOrder)) {
        errors.push(`Tier ${index} sortOrder must be a safe integer.`);
      }
    });
    if (normalized.length === 0) {
      errors.unshift('At least one tier is required.');
    }
    if (new Set(normalized.map((tier) => tier.sortOrder)).size !== normalized.length) {
      errors.push('sortOrder values must be unique.');
    }
    if (errors.length > 0) {
      throw tierValidationFailed(errors);
    }
    return normalized;
  }

  private async insertTiers(client: PoolClient, priceVersionId: string, tiers: PriceTierInput[]) {
    for (const tier of tiers) {
      await client.query(
        `INSERT INTO billing_price_tiers (
           id, price_version_id, min_vehicles, max_vehicles, unit_price_cents,
           sort_order, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,transaction_timestamp(),transaction_timestamp())`,
        [
          randomUUID(),
          priceVersionId,
          tier.minVehicles,
          tier.maxVehicles,
          tier.unitPriceCents,
          tier.sortOrder ?? 0,
        ],
      );
    }
  }

  private async insertAudit(
    client: PoolClient,
    input: {
      actorUserId?: string;
      action: string;
      entityType: string;
      entityId: string;
      before?: unknown;
      after?: unknown;
      reason?: string;
      changedFields?: string[];
    },
  ) {
    await client.query(
      `INSERT INTO billing_audit_logs (
         id, actor_user_id, action, entity_type, entity_id, before_json,
         after_json, reason, changed_fields_json, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9::jsonb,transaction_timestamp())`,
      [
        randomUUID(),
        input.actorUserId ?? null,
        input.action,
        input.entityType,
        input.entityId,
        input.before == null ? null : JSON.stringify(sanitizeBillingAuditPayload(input.before)),
        input.after == null ? null : JSON.stringify(sanitizeBillingAuditPayload(input.after)),
        input.reason ?? null,
        input.changedFields ? JSON.stringify(input.changedFields) : null,
      ],
    );
  }

  private resolveExternalTarget(): {
    kind: 'NONE';
    reason: 'STRIPE_NOT_CONFIGURED' | 'STRIPE_TARGET_UNVERIFIED' | 'STRIPE_CONSUMER_DISABLED';
  } {
    const secretKey = process.env.STRIPE_SECRET_KEY?.trim() ?? '';
    if (!secretKey) {
      return { kind: 'NONE', reason: 'STRIPE_NOT_CONFIGURED' };
    }
    if (process.env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED !== 'true') {
      return { kind: 'NONE', reason: 'STRIPE_CONSUMER_DISABLED' };
    }
    // P2 deliberately has no authenticated Stripe Account verifier or v2
    // consumer. Environment assertions alone cannot make an immutable target
    // verified; P5 may add the STRIPE branch after provider identity attestation.
    return { kind: 'NONE', reason: 'STRIPE_TARGET_UNVERIFIED' };
  }

  private async insertPublishFact(
    client: PoolClient,
    input: {
      priceVersionId: string;
      priceBookId: string;
      transitionAt: Date;
      publishedAt: Date;
    },
  ) {
    const idempotencyKey = `price-version-publish:${input.priceVersionId}:${input.publishedAt.toISOString()}`;
    const payload = {
      payloadVersion: 2,
      priceVersionId: input.priceVersionId,
      priceBookId: input.priceBookId,
      transitionAt: input.transitionAt.toISOString(),
      publishedAt: input.publishedAt.toISOString(),
      idempotencyKey,
      externalTarget: this.resolveExternalTarget(),
    };
    const outboxId = randomUUID();
    const inserted = await client.query(
      `INSERT INTO billing_domain_event_outbox (
         id, event_type, aggregate_type, aggregate_id, payload_version, payload,
         occurred_at, status, retry_count, idempotency_key, created_at
       ) VALUES ($1,'billing.price_version.published','BillingPriceVersion',$2,2,$3::jsonb,
                 $4,'PENDING',0,$5,transaction_timestamp())
       ON CONFLICT (idempotency_key) DO NOTHING
       RETURNING id`,
      [
        outboxId,
        input.priceVersionId,
        JSON.stringify(payload),
        input.publishedAt,
        idempotencyKey,
      ],
    );
    if ((inserted.rowCount ?? 0) > 0) {
      await insertOutboxParentPriceVersionGuardReference(client, {
        priceVersionId: input.priceVersionId,
        outboxEventId: inserted.rows[0]?.id ?? outboxId,
      });
    }
    // P2 protocol isolation: no delivery row is created. The v1 billing.primary
    // consumer can only claim delivery rows and therefore cannot claim payload-v2.
  }

  private async countScheduledCancellationBlockingReferences(
    client: PoolClient,
    priceVersionId: string,
  ) {
    const references = await client.query<{ reference_count: string }>(
      `SELECT (
         (SELECT count(*) FROM billing_subscriptions WHERE price_version_id = $1) +
         (SELECT count(*) FROM billing_subscription_items
          WHERE price_version_id = $1
             OR price_tier_id IN (
               SELECT id FROM billing_price_tiers WHERE price_version_id = $1
             )) +
         (SELECT count(*) FROM billing_usage_snapshots
          WHERE price_version_id = $1
             OR price_tier_id IN (
               SELECT id FROM billing_price_tiers WHERE price_version_id = $1
             )) +
         (SELECT count(*) FROM billing_organization_price_overrides WHERE price_version_id = $1) +
         (SELECT count(*) FROM billing_stripe_catalog_mappings WHERE price_version_id = $1) +
         (SELECT count(*) FROM billing_price_version_guard_references g
          WHERE g.price_version_id = $1
            AND NOT (
              g.source_kind = 'OUTBOX_PARENT'
              AND g.outbox_event_id IN (
                SELECT o.id
                FROM billing_domain_event_outbox o
                WHERE o.aggregate_id = $1
                  AND o.event_type = 'billing.price_version.published'
              )
            ))
       )::text AS reference_count`,
      [priceVersionId],
    );
    return Number(references.rows[0]?.reference_count ?? 0);
  }

  private async retirePublishOutboxGuardsForScheduledCancellation(
    client: PoolClient,
    priceVersionId: string,
  ) {
    await client.query(
      `DELETE FROM billing_price_version_guard_references g
       USING billing_domain_event_outbox o
       WHERE g.outbox_event_id = o.id
         AND g.source_kind = 'OUTBOX_PARENT'
         AND g.price_version_id = $1
         AND o.aggregate_id = $1
         AND o.event_type = 'billing.price_version.published'`,
      [priceVersionId],
    );
    await client.query(
      `UPDATE billing_domain_event_outbox
       SET status = 'FAILED'
       WHERE aggregate_id = $1
         AND event_type = 'billing.price_version.published'
         AND status IN ('PENDING', 'PROCESSING')`,
      [priceVersionId],
    );
  }

  private async countCommercialReferences(client: PoolClient, priceVersionId: string) {
    const references = await client.query<{ reference_count: string }>(
      `SELECT (
         (SELECT count(*) FROM billing_subscriptions WHERE price_version_id = $1) +
         (SELECT count(*) FROM billing_subscription_items
          WHERE price_version_id = $1
             OR price_tier_id IN (
               SELECT id FROM billing_price_tiers WHERE price_version_id = $1
             )) +
         (SELECT count(*) FROM billing_usage_snapshots
          WHERE price_version_id = $1
             OR price_tier_id IN (
               SELECT id FROM billing_price_tiers WHERE price_version_id = $1
             )) +
         (SELECT count(*) FROM billing_organization_price_overrides WHERE price_version_id = $1) +
         (SELECT count(*) FROM billing_stripe_catalog_mappings WHERE price_version_id = $1) +
         (SELECT count(*) FROM billing_price_version_guard_references WHERE price_version_id = $1)
       )::text AS reference_count`,
      [priceVersionId],
    );
    return Number(references.rows[0]?.reference_count ?? 0);
  }

  private async assertContinuousWindows(
    client: PoolClient,
    priceBookId: string,
    referenceAt: Date,
  ) {
    const result = await client.query<{ overlaps: string; gaps: string; futures: string }>(
      `WITH published AS (
         SELECT id, effective_from, effective_to, status
         FROM billing_price_versions
         WHERE price_book_id = $1
           AND published_at IS NOT NULL
           AND cancelled_at IS NULL
           AND effective_from IS NOT NULL
       ),
       overlap_count AS (
         SELECT count(*)::text AS value
         FROM published a
         JOIN published b ON a.id < b.id
          AND tsrange(a.effective_from, COALESCE(a.effective_to, 'infinity'::timestamp), '[)')
              && tsrange(b.effective_from, COALESCE(b.effective_to, 'infinity'::timestamp), '[)')
       ),
       ordered AS (
         SELECT *,
           lag(effective_to) OVER (ORDER BY effective_from, id) AS prior_to,
           row_number() OVER (ORDER BY effective_from, id) AS rn
         FROM published
       ),
       gap_count AS (
         SELECT count(*)::text AS value
         FROM ordered
         WHERE rn > 1 AND prior_to IS DISTINCT FROM effective_from
       ),
       future_count AS (
         SELECT count(*)::text AS value
         FROM published
         WHERE status = 'ACTIVE' AND effective_from > $2
       )
       SELECT overlap_count.value AS overlaps,
              gap_count.value AS gaps,
              future_count.value AS futures
       FROM overlap_count, gap_count, future_count`,
      [priceBookId, referenceAt],
    );
    const row = result.rows[0];
    if (Number(row.overlaps) > 0 || Number(row.gaps) > 0 || Number(row.futures) > 1) {
      throw pricebookConflict(
        'CONCURRENT_PUBLISH',
        'Publication would violate effective-window continuity.',
        {
          overlaps: Number(row.overlaps),
          gaps: Number(row.gaps),
          futurePublished: Number(row.futures),
        },
      );
    }
  }
}

export const PRICEBOOK_MUTATION_MAX_ATTEMPTS = MAX_TRANSACTION_ATTEMPTS;
