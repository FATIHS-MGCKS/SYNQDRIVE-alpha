import { BillingInterval, BillingStripeMode, BillingTierMode } from '@prisma/client';
import {
  PriceVersionPublishedV2Payload,
  StripeCatalogExternalTarget,
  resolveStripeCatalogExternalTarget,
} from './billing-stripe-catalog-v2-consumer';

export const CBE_CATALOG_PUBLISH_MANIFEST_SCHEMA = 'cbe.catalog-publish-manifest.v1' as const;
export const CBE_CATALOG_PUBLISH_MANIFEST_VERSION = 1 as const;

export const StripeCatalogPublishManifestErrorCode = {
  INVALID_SHAPE: 'STRIPE_CATALOG_MANIFEST_INVALID_SHAPE',
  SCHEMA_MISMATCH: 'STRIPE_CATALOG_MANIFEST_SCHEMA_MISMATCH',
  VERSION_MISMATCH: 'STRIPE_CATALOG_MANIFEST_VERSION_MISMATCH',
  PRICE_VERSION_MISMATCH: 'STRIPE_CATALOG_MANIFEST_PRICE_VERSION_MISMATCH',
  EXTERNAL_TARGET_MISMATCH: 'STRIPE_CATALOG_MANIFEST_EXTERNAL_TARGET_MISMATCH',
  IDEMPOTENCY_MISMATCH: 'STRIPE_CATALOG_MANIFEST_IDEMPOTENCY_MISMATCH',
  POISON_MODE_MISMATCH: 'STRIPE_CATALOG_POISON_MODE_MISMATCH',
  POISON_ACCOUNT_MISMATCH: 'STRIPE_CATALOG_POISON_ACCOUNT_MISMATCH',
} as const;

export type StripeCatalogPublishManifestErrorCode =
  (typeof StripeCatalogPublishManifestErrorCode)[keyof typeof StripeCatalogPublishManifestErrorCode];

export interface CatalogPublishSyncManifest {
  schema: typeof CBE_CATALOG_PUBLISH_MANIFEST_SCHEMA;
  manifestVersion: typeof CBE_CATALOG_PUBLISH_MANIFEST_VERSION;
  priceVersionId: string;
  priceBookId: string;
  publishedAt: string;
  idempotencyKey: string;
  intentRevision: number;
  externalTarget: StripeCatalogExternalTarget;
  stripeMode: BillingStripeMode;
  currency: string;
  billingInterval: BillingInterval;
  tierMode: BillingTierMode;
  tierCount: number;
  deliveryIdempotencyKey: string;
}

export interface CatalogPublishManifestContext {
  priceVersionId: string;
  priceBookId: string;
  publishedAt: Date | string;
  currency: string;
  billingInterval: BillingInterval;
  tierMode: BillingTierMode;
  tierCount: number;
  intentRevision?: number;
}

export function buildCatalogSyncDeliveryIdempotencyKey(input: {
  priceVersionId: string;
  stripeMode: BillingStripeMode;
  stripeAccountId: string;
  intentRevision: number;
}): string {
  return `catalog-sync:${input.priceVersionId}:${input.stripeMode}:${input.stripeAccountId}:${input.intentRevision}`;
}

export function buildCatalogPublishSyncManifest(input: {
  publishPayload: Pick<
    PriceVersionPublishedV2Payload,
    'priceVersionId' | 'priceBookId' | 'publishedAt' | 'idempotencyKey' | 'externalTarget'
  >;
  context: CatalogPublishManifestContext;
  intentRevision?: number;
}): CatalogPublishSyncManifest {
  const intentRevision = input.intentRevision ?? input.context.intentRevision ?? 1;
  const externalTarget = input.publishPayload.externalTarget;
  const stripeMode =
    externalTarget.kind === 'STRIPE'
      ? externalTarget.stripeMode
      : resolveRuntimeStripeModeFromEnv();

  const stripeAccountId =
    externalTarget.kind === 'STRIPE' ? externalTarget.stripeAccountId : 'UNVERIFIED';

  const publishedAt =
    typeof input.context.publishedAt === 'string'
      ? input.context.publishedAt
      : input.context.publishedAt.toISOString();

  return {
    schema: CBE_CATALOG_PUBLISH_MANIFEST_SCHEMA,
    manifestVersion: CBE_CATALOG_PUBLISH_MANIFEST_VERSION,
    priceVersionId: input.publishPayload.priceVersionId,
    priceBookId: input.publishPayload.priceBookId,
    publishedAt,
    idempotencyKey: input.publishPayload.idempotencyKey,
    intentRevision,
    externalTarget,
    stripeMode,
    currency: input.context.currency,
    billingInterval: input.context.billingInterval,
    tierMode: input.context.tierMode,
    tierCount: input.context.tierCount,
    deliveryIdempotencyKey: buildCatalogSyncDeliveryIdempotencyKey({
      priceVersionId: input.publishPayload.priceVersionId,
      stripeMode,
      stripeAccountId,
      intentRevision,
    }),
  };
}

function resolveRuntimeStripeModeFromEnv(): BillingStripeMode {
  const target = resolveStripeCatalogExternalTarget(process.env);
  if (target.kind === 'STRIPE') {
    return target.stripeMode;
  }
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim() ?? '';
  return secretKey.startsWith('sk_live_') ? BillingStripeMode.LIVE : BillingStripeMode.TEST;
}

export function validateCatalogPublishSyncManifest(
  manifest: unknown,
): { ok: true; manifest: CatalogPublishSyncManifest } | { ok: false; code: string; issues: string[] } {
  const issues: string[] = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return {
      ok: false,
      code: StripeCatalogPublishManifestErrorCode.INVALID_SHAPE,
      issues: ['manifest must be an object'],
    };
  }
  const row = manifest as Record<string, unknown>;

  if (row.schema !== CBE_CATALOG_PUBLISH_MANIFEST_SCHEMA) {
    issues.push(`schema must be ${CBE_CATALOG_PUBLISH_MANIFEST_SCHEMA}`);
  }
  if (row.manifestVersion !== CBE_CATALOG_PUBLISH_MANIFEST_VERSION) {
    issues.push(`manifestVersion must be ${CBE_CATALOG_PUBLISH_MANIFEST_VERSION}`);
  }
  for (const key of [
    'priceVersionId',
    'priceBookId',
    'publishedAt',
    'idempotencyKey',
    'deliveryIdempotencyKey',
    'currency',
  ] as const) {
    if (typeof row[key] !== 'string' || !String(row[key]).trim()) {
      issues.push(`${key} must be a non-empty string`);
    }
  }
  if (typeof row.intentRevision !== 'number' || !Number.isInteger(row.intentRevision) || row.intentRevision < 1) {
    issues.push('intentRevision must be a positive integer');
  }
  if (typeof row.tierCount !== 'number' || row.tierCount < 1) {
    issues.push('tierCount must be >= 1');
  }
  if (!row.externalTarget || typeof row.externalTarget !== 'object') {
    issues.push('externalTarget must be present');
  }

  if (issues.length > 0) {
    return {
      ok: false,
      code: issues.some((issue) => issue.startsWith('schema'))
        ? StripeCatalogPublishManifestErrorCode.SCHEMA_MISMATCH
        : StripeCatalogPublishManifestErrorCode.INVALID_SHAPE,
      issues,
    };
  }

  return { ok: true, manifest: row as unknown as CatalogPublishSyncManifest };
}

export function assertManifestMatchesPublishPayload(input: {
  manifest: CatalogPublishSyncManifest;
  publishPayload: PriceVersionPublishedV2Payload;
}): void {
  if (input.manifest.priceVersionId !== input.publishPayload.priceVersionId) {
    throw manifestError(
      StripeCatalogPublishManifestErrorCode.PRICE_VERSION_MISMATCH,
      'manifest priceVersionId does not match publish payload',
    );
  }
  if (input.manifest.priceBookId !== input.publishPayload.priceBookId) {
    throw manifestError(
      StripeCatalogPublishManifestErrorCode.PRICE_VERSION_MISMATCH,
      'manifest priceBookId does not match publish payload',
    );
  }
  if (input.manifest.idempotencyKey !== input.publishPayload.idempotencyKey) {
    throw manifestError(
      StripeCatalogPublishManifestErrorCode.IDEMPOTENCY_MISMATCH,
      'manifest idempotencyKey does not match publish payload',
    );
  }
  assertExternalTargetsEqual(input.manifest.externalTarget, input.publishPayload.externalTarget);
}

export function assertWorkerRuntimeMatchesPayloadTarget(input: {
  payloadTarget: StripeCatalogExternalTarget;
  runtimeTarget?: StripeCatalogExternalTarget;
  env?: NodeJS.ProcessEnv;
}): void {
  const runtime = input.runtimeTarget ?? resolveStripeCatalogExternalTarget(input.env ?? process.env);
  if (input.payloadTarget.kind !== 'STRIPE') {
    return;
  }
  if (runtime.kind !== 'STRIPE') {
    throw manifestError(
      StripeCatalogPublishManifestErrorCode.EXTERNAL_TARGET_MISMATCH,
      `runtime external target is ${runtime.kind}`,
    );
  }
  if (input.payloadTarget.stripeMode !== runtime.stripeMode) {
    throw manifestError(
      StripeCatalogPublishManifestErrorCode.POISON_MODE_MISMATCH,
      'payload stripeMode does not match authenticated runtime mode',
    );
  }
  if (input.payloadTarget.stripeAccountId !== runtime.stripeAccountId) {
    throw manifestError(
      StripeCatalogPublishManifestErrorCode.POISON_ACCOUNT_MISMATCH,
      'payload stripeAccountId does not match authenticated runtime account',
    );
  }
}

function assertExternalTargetsEqual(
  left: StripeCatalogExternalTarget,
  right: StripeCatalogExternalTarget,
): void {
  if (left.kind !== right.kind) {
    throw manifestError(
      StripeCatalogPublishManifestErrorCode.EXTERNAL_TARGET_MISMATCH,
      'externalTarget kind mismatch',
    );
  }
  if (left.kind === 'NONE' && right.kind === 'NONE' && left.reason !== right.reason) {
    throw manifestError(
      StripeCatalogPublishManifestErrorCode.EXTERNAL_TARGET_MISMATCH,
      'externalTarget NONE reason mismatch',
    );
  }
  if (left.kind === 'STRIPE' && right.kind === 'STRIPE') {
    if (left.stripeMode !== right.stripeMode || left.stripeAccountId !== right.stripeAccountId) {
      throw manifestError(
        StripeCatalogPublishManifestErrorCode.EXTERNAL_TARGET_MISMATCH,
        'externalTarget STRIPE branch mismatch',
      );
    }
  }
}

function manifestError(code: string, message: string): Error {
  const error = new Error(message);
  (error as Error & { code: string }).code = code;
  return error;
}