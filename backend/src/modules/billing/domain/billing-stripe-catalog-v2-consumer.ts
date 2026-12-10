import { BillingStripeMode } from '@prisma/client';
import { BillingDomainEventType } from './billing-domain.events';
import {
  resolvePersistedStripeCatalogAccountId,
  STRIPE_CATALOG_HISTORIC_ACCOUNT_ID,
} from './stripe-catalog-mapping';

export const BILLING_STRIPE_CATALOG_V2_CONSUMER_ID = 'billing.stripe_catalog.v2' as const;
export const BILLING_STRIPE_CATALOG_V2_OUTBOX_PAYLOAD_VERSION = 2 as const;

export const StripeCatalogExternalTargetReason = {
  STRIPE_NOT_CONFIGURED: 'STRIPE_NOT_CONFIGURED',
  STRIPE_CONSUMER_DISABLED: 'STRIPE_CONSUMER_DISABLED',
  STRIPE_TARGET_UNVERIFIED: 'STRIPE_TARGET_UNVERIFIED',
} as const;

export type StripeCatalogExternalTarget =
  | { kind: 'NONE'; reason: (typeof StripeCatalogExternalTargetReason)[keyof typeof StripeCatalogExternalTargetReason] }
  | { kind: 'STRIPE'; stripeMode: BillingStripeMode; stripeAccountId: string };

export function isStripeCatalogV2ConsumerEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED === 'true';
}

export function isStripeCatalogExternalTargetAttested(stripeAccountId: string): boolean {
  if (!stripeAccountId || stripeAccountId === STRIPE_CATALOG_HISTORIC_ACCOUNT_ID) {
    return false;
  }
  const lowered = stripeAccountId.toLowerCase();
  if (lowered.includes('unverified') || lowered.includes('fixture')) {
    return false;
  }
  return /^acct_[A-Za-z0-9_]+$/.test(stripeAccountId);
}

export function mapStripeEnvironmentToMode(
  environment: string | undefined | null,
): BillingStripeMode | null {
  const value = environment?.trim().toUpperCase();
  if (value === 'LIVE') return BillingStripeMode.LIVE;
  if (value === 'TEST') return BillingStripeMode.TEST;
  return null;
}

export function resolveStripeCatalogExternalTarget(
  env: NodeJS.ProcessEnv = process.env,
): StripeCatalogExternalTarget {
  const secretKey = env.STRIPE_SECRET_KEY?.trim() ?? '';
  if (!secretKey) {
    return { kind: 'NONE', reason: StripeCatalogExternalTargetReason.STRIPE_NOT_CONFIGURED };
  }
  if (!isStripeCatalogV2ConsumerEnabled(env)) {
    return { kind: 'NONE', reason: StripeCatalogExternalTargetReason.STRIPE_CONSUMER_DISABLED };
  }

  const stripeAccountId = resolvePersistedStripeCatalogAccountId({
    configuredAccountId: env.STRIPE_ACCOUNT_ID,
    accountIdVerified: env.STRIPE_ACCOUNT_ID_VERIFIED === 'true',
  });

  if (!isStripeCatalogExternalTargetAttested(stripeAccountId)) {
    return { kind: 'NONE', reason: StripeCatalogExternalTargetReason.STRIPE_TARGET_UNVERIFIED };
  }

  const stripeMode =
    mapStripeEnvironmentToMode(env.STRIPE_ENVIRONMENT) ??
    (secretKey.startsWith('sk_live_') ? BillingStripeMode.LIVE : BillingStripeMode.TEST);

  return { kind: 'STRIPE', stripeMode, stripeAccountId };
}

export function isStripeCatalogV2OutboxEvent(input: {
  eventType: string;
  payloadVersion: number;
}): boolean {
  return (
    input.eventType === BillingDomainEventType.PRICE_VERSION_PUBLISHED
    && input.payloadVersion === BILLING_STRIPE_CATALOG_V2_OUTBOX_PAYLOAD_VERSION
  );
}

export interface PriceVersionPublishedV2Payload {
  payloadVersion: number;
  priceVersionId: string;
  priceBookId: string;
  transitionAt: string;
  publishedAt: string;
  idempotencyKey: string;
  externalTarget: StripeCatalogExternalTarget;
}

export function parsePriceVersionPublishedV2Payload(
  payload: unknown,
): PriceVersionPublishedV2Payload | null {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return null;
  }
  const row = payload as Record<string, unknown>;
  if (row.payloadVersion !== BILLING_STRIPE_CATALOG_V2_OUTBOX_PAYLOAD_VERSION) {
    return null;
  }
  if (typeof row.priceVersionId !== 'string') return null;
  if (typeof row.priceBookId !== 'string') return null;
  if (typeof row.idempotencyKey !== 'string') return null;
  if (!row.externalTarget || typeof row.externalTarget !== 'object') return null;

  return row as unknown as PriceVersionPublishedV2Payload;
}

export function shouldDispatchStripeCatalogSync(
  externalTarget: StripeCatalogExternalTarget,
): externalTarget is Extract<StripeCatalogExternalTarget, { kind: 'STRIPE' }> {
  return externalTarget.kind === 'STRIPE';
}