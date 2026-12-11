import type { StatusTone } from '../../../components/patterns/status-utils';
import type { PriceVersionDisplayStatus } from './master-pricing.utils';

export function isCatalogVersionMappable(status: PriceVersionDisplayStatus): boolean {
  return status === 'PUBLISHED' || status === 'SCHEDULED';
}

export function isStripeRuntimeMode(
  value: string | null | undefined,
): value is 'TEST' | 'LIVE' {
  return value === 'TEST' || value === 'LIVE';
}

export function isStripeModeRuntimeAligned(
  panelMode: 'TEST' | 'LIVE',
  runtimeStripeMode: string | null | undefined,
): boolean {
  return isStripeRuntimeMode(runtimeStripeMode) && panelMode === runtimeStripeMode;
}

export function stripeMappingStatusTone(status: string | null | undefined): StatusTone {
  switch (status) {
    case 'SYNCED':
      return 'success';
    case 'PENDING':
      return 'warning';
    case 'FAILED':
      return 'critical';
    default:
      return 'neutral';
  }
}