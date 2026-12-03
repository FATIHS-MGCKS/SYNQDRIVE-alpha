import type { MasterDashboardConsumerErrorCode } from '../../../../shared/master-dashboard/consumer-safe-error-contract';
import {
  MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS,
  legacyMarkerToConsumerCode,
  masterDashboardConsumerErrorI18nKey,
} from '../../../../shared/master-dashboard/consumer-safe-error-contract';
import type { TranslationKey } from '../../i18n/translations/en';

export function resolveModuleErrorI18nKey(marker: string): TranslationKey {
  const allowed = new Set<string>(Object.values(MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS));
  const code: MasterDashboardConsumerErrorCode = allowed.has(marker)
    ? legacyMarkerToConsumerCode(marker)
    : 'internal_unavailable';
  return masterDashboardConsumerErrorI18nKey(code) as TranslationKey;
}