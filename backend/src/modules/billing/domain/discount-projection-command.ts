import {
  BillingDomainEventOutboxDeliveryStatus,
  BillingDomainEventOutboxStatus,
  Prisma,
} from '@prisma/client';
import { isBillingCommercialBlockEnabled } from '../entitlement-bridge.service';
import {
  assertValidCbePayload,
  CBE_DISCOUNT_PROJECTION_V1,
  type CbeDiscountProjectionCommandV1,
  validateCbePayload,
} from '../contracts/cbe';
import { sanitizeBillingAuditPayload } from './billing-command';
import { BillingDomainEventType } from './billing-domain.events';

export const DISCOUNT_PROJECTION_COMMAND_EMIT_ENV = 'DISCOUNT_PROJECTION_COMMAND_EMIT' as const;

export const BILLING_OUTBOX_STI_DISCOUNT_PROJECTION_CONSUMER_ID =
  'billing.sti.discount_projection' as const;

export const DiscountProjectionCommandRejectCode = {
  SCHEMA_VALIDATION_FAILED: 'SCHEMA_VALIDATION_FAILED',
  EMIT_DISABLED: 'EMIT_DISABLED',
  COMMERCIAL_BLOCK_ACTIVE: 'COMMERCIAL_BLOCK_ACTIVE',
  CROSS_TENANT_SCOPE_VIOLATION: 'CROSS_TENANT_SCOPE_VIOLATION',
  STALE_REVISION: 'STALE_REVISION',
  REVISION_NOT_MONOTONIC: 'REVISION_NOT_MONOTONIC',
} as const;

export type DiscountProjectionCommandRejectCode =
  (typeof DiscountProjectionCommandRejectCode)[keyof typeof DiscountProjectionCommandRejectCode];

export const DISCOUNT_PROJECTION_OUTBOX_EVENT_TYPE =
  BillingDomainEventType.DISCOUNT_PROJECTION_COMMAND;

export function isDiscountProjectionCommandEmitEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env[DISCOUNT_PROJECTION_COMMAND_EMIT_ENV] === 'true';
}

export function isDiscountProjectionEmitBlocked(env: NodeJS.ProcessEnv = process.env): boolean {
  if (!isDiscountProjectionCommandEmitEnabled(env)) {
    return true;
  }
  return isBillingCommercialBlockEnabled(env);
}

export function buildDiscountProjectionCommand(
  input: Omit<CbeDiscountProjectionCommandV1, 'schemaVersion'> & {
    schemaVersion?: typeof CBE_DISCOUNT_PROJECTION_V1;
  },
): CbeDiscountProjectionCommandV1 {
  return {
    schemaVersion: CBE_DISCOUNT_PROJECTION_V1,
    ...input,
  };
}

export function assertDiscountProjectionCommandTenantScope(params: {
  commandOrganizationId: string;
  subscriptionOrganizationId: string;
  billingSubscriptionId: string;
  commandBillingSubscriptionId: string;
}): void {
  if (params.commandOrganizationId !== params.subscriptionOrganizationId) {
    throw new DiscountProjectionCommandScopeError(
      DiscountProjectionCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION,
    );
  }
  if (params.commandBillingSubscriptionId !== params.billingSubscriptionId) {
    throw new DiscountProjectionCommandScopeError(
      DiscountProjectionCommandRejectCode.CROSS_TENANT_SCOPE_VIOLATION,
    );
  }
}

export class DiscountProjectionCommandScopeError extends Error {
  constructor(readonly rejectCode: DiscountProjectionCommandRejectCode) {
    super(rejectCode);
    this.name = 'DiscountProjectionCommandScopeError';
  }
}

/**
 * True when the command revision is strictly older than the aggregate's last accepted revision.
 */
export function isStaleDiscountProjectionRevision(params: {
  commandRevision: number;
  lastAcceptedRevision: number;
}): boolean {
  return params.commandRevision < params.lastAcceptedRevision;
}

/**
 * Next revision for a billing discount aggregate after a successful emit (monotonic per discount).
 */
export function nextDiscountProjectionRevision(lastAcceptedRevision: number): number {
  if (!Number.isInteger(lastAcceptedRevision) || lastAcceptedRevision < 0) {
    throw new Error('lastAcceptedRevision must be a non-negative integer');
  }
  return lastAcceptedRevision + 1;
}

export function assertMonotonicDiscountProjectionRevision(params: {
  commandRevision: number;
  lastAcceptedRevision: number;
}): void {
  if (isStaleDiscountProjectionRevision(params)) {
    throw new DiscountProjectionCommandRevisionError(
      DiscountProjectionCommandRejectCode.STALE_REVISION,
    );
  }
  if (params.commandRevision === params.lastAcceptedRevision) {
    throw new DiscountProjectionCommandRevisionError(
      DiscountProjectionCommandRejectCode.REVISION_NOT_MONOTONIC,
    );
  }
}

export class DiscountProjectionCommandRevisionError extends Error {
  constructor(readonly rejectCode: DiscountProjectionCommandRejectCode) {
    super(rejectCode);
    this.name = 'DiscountProjectionCommandRevisionError';
  }
}

export type DiscountProjectionCommandParseResult =
  | { ok: true; command: CbeDiscountProjectionCommandV1 }
  | { ok: false; rejectCode: DiscountProjectionCommandRejectCode };

export function parseDiscountProjectionCommand(
  raw: unknown,
): DiscountProjectionCommandParseResult {
  if (!validateCbePayload('discountProjection', raw)) {
    return {
      ok: false,
      rejectCode: DiscountProjectionCommandRejectCode.SCHEMA_VALIDATION_FAILED,
    };
  }
  return { ok: true, command: raw as CbeDiscountProjectionCommandV1 };
}

export interface DiscountProjectionCommandEmitInput {
  command: CbeDiscountProjectionCommandV1;
  /** Last accepted revision for `billingDiscountId` (0 when none emitted yet). */
  lastAcceptedRevision: number;
  subscriptionOrganizationId: string;
  occurredAt?: Date;
  consumerIds?: string[];
}

export type DiscountProjectionCommandEmitResult =
  | { emitted: false; reason: 'feature_disabled' | 'commercial_block' }
  | {
      emitted: false;
      reason: 'rejected';
      rejectCode: DiscountProjectionCommandRejectCode;
    }
  | {
      emitted: true;
      outboxEventId: string;
      aggregateId: string;
      idempotencyKey: string;
      acceptedRevision: number;
    };

/**
 * Atomic producer for `cbe.discount-projection.v1` outbox rows (SUB-P2-PR-029 / MILESTONE-SUB-DISCOUNT-COMMAND).
 * Gated by `DISCOUNT_PROJECTION_COMMAND_EMIT` — default off; blocked when `BILLING_COMMERCIAL_BLOCK` is armed.
 */
export class DiscountProjectionCommandPublisher {
  isEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
    return isDiscountProjectionCommandEmitEnabled(env);
  }

  resolveEmitBlockReason(
    env: NodeJS.ProcessEnv = process.env,
  ): 'feature_disabled' | 'commercial_block' | null {
    if (!isDiscountProjectionCommandEmitEnabled(env)) {
      return 'feature_disabled';
    }
    if (isBillingCommercialBlockEnabled(env)) {
      return 'commercial_block';
    }
    return null;
  }

  async emitInTransaction(
    tx: Prisma.TransactionClient,
    input: DiscountProjectionCommandEmitInput,
  ): Promise<DiscountProjectionCommandEmitResult> {
    const blockReason = this.resolveEmitBlockReason();
    if (blockReason === 'feature_disabled') {
      return { emitted: false, reason: 'feature_disabled' };
    }
    if (blockReason === 'commercial_block') {
      return { emitted: false, reason: 'commercial_block' };
    }

    const parsed = parseDiscountProjectionCommand(input.command);
    if (!parsed.ok) {
      return {
        emitted: false,
        reason: 'rejected',
        rejectCode: parsed.rejectCode,
      };
    }
    const command = parsed.command;

    try {
      assertDiscountProjectionCommandTenantScope({
        commandOrganizationId: command.organizationId,
        subscriptionOrganizationId: input.subscriptionOrganizationId,
        billingSubscriptionId: command.billingSubscriptionId,
        commandBillingSubscriptionId: command.billingSubscriptionId,
      });
    } catch (error) {
      if (error instanceof DiscountProjectionCommandScopeError) {
        return {
          emitted: false,
          reason: 'rejected',
          rejectCode: error.rejectCode,
        };
      }
      throw error;
    }

    assertValidCbePayload('discountProjection', command);

    const existing = await tx.billingDomainEventOutbox.findUnique({
      where: { idempotencyKey: command.idempotencyKey },
    });
    if (existing) {
      return {
        emitted: true,
        outboxEventId: existing.id,
        aggregateId: existing.aggregateId,
        idempotencyKey: existing.idempotencyKey,
        acceptedRevision: command.revision,
      };
    }

    try {
      assertMonotonicDiscountProjectionRevision({
        commandRevision: command.revision,
        lastAcceptedRevision: input.lastAcceptedRevision,
      });
    } catch (error) {
      if (error instanceof DiscountProjectionCommandRevisionError) {
        return {
          emitted: false,
          reason: 'rejected',
          rejectCode: error.rejectCode,
        };
      }
      throw error;
    }

    const event = await tx.billingDomainEventOutbox.create({
      data: {
        eventType: DISCOUNT_PROJECTION_OUTBOX_EVENT_TYPE,
        aggregateType: 'BillingDiscount',
        aggregateId: command.billingDiscountId,
        organizationId: command.organizationId,
        payloadVersion: 1,
        payload: sanitizeBillingAuditPayload(
          command as unknown as Record<string, unknown>,
        ) as Prisma.InputJsonValue,
        occurredAt: input.occurredAt ?? new Date(),
        idempotencyKey: command.idempotencyKey,
        status: BillingDomainEventOutboxStatus.PENDING,
      },
    });

    const consumerIds = input.consumerIds?.length
      ? input.consumerIds
      : [BILLING_OUTBOX_STI_DISCOUNT_PROJECTION_CONSUMER_ID];

    for (const consumerId of consumerIds) {
      await tx.billingDomainEventOutboxDelivery.create({
        data: {
          outboxEventId: event.id,
          consumerId,
          status: BillingDomainEventOutboxDeliveryStatus.PENDING,
        },
      });
    }

    return {
      emitted: true,
      outboxEventId: event.id,
      aggregateId: command.billingDiscountId,
      idempotencyKey: command.idempotencyKey,
      acceptedRevision: command.revision,
    };
  }
}