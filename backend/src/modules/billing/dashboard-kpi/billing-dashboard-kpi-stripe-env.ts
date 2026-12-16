import { BillingStripeMode } from '@prisma/client';
import { resolveStripeModeFromSecretKey } from '../migration/billing-legacy-backfill.util';

export type BillingDashboardProducerStripeEnvironment = 'LIVE' | 'TEST' | 'UNKNOWN';

export function resolveBillingDashboardProducerStripeEnvironment(
  stripeSecretKey: string | undefined | null,
): BillingDashboardProducerStripeEnvironment {
  if (!stripeSecretKey?.trim()) {
    return 'UNKNOWN';
  }
  const mode = resolveStripeModeFromSecretKey(stripeSecretKey);
  if (mode === BillingStripeMode.LIVE) {
    return 'LIVE';
  }
  if (mode === BillingStripeMode.TEST) {
    return 'TEST';
  }
  return 'UNKNOWN';
}

export function billingDashboardStripeEnvironmentToPrismaMode(
  stripeEnvironment: BillingDashboardProducerStripeEnvironment,
): BillingStripeMode | null {
  if (stripeEnvironment === 'LIVE') {
    return BillingStripeMode.LIVE;
  }
  if (stripeEnvironment === 'TEST') {
    return BillingStripeMode.TEST;
  }
  return null;
}