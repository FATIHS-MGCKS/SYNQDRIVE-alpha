import type { SupportedLocale } from '../../../i18n/locales';
import {
  formatDashboardInteger,
  formatDashboardMoneyFromIsoMinorUnits,
} from '../../dashboard/master-dashboard-format';
import type { MasterDashboardTranslate } from '../../dashboard/dashboard.utils';
import type {
  MasterDashboardV2BusinessSectionAvailability,
  MasterDashboardV2FinancialKpiDisplayState,
  MasterDashboardV2FinancialMoneyKpi,
  MasterDashboardV2FinancialSimpleMoneyKpi,
  MasterDashboardV2OrgCountKpi,
} from './master-dashboard-v2-business.types';

export function businessSectionStatusMessage(
  availability: MasterDashboardV2BusinessSectionAvailability | undefined,
  t: MasterDashboardTranslate,
  blockedKey: string,
  unavailableKey: string,
): string | null {
  switch (availability) {
    case 'BLOCKED_EXTERNAL':
      return t(blockedKey as Parameters<typeof t>[0]);
    case 'UNAVAILABLE':
    case 'NOT_IMPLEMENTED':
      return t(unavailableKey as Parameters<typeof t>[0]);
    default:
      return null;
  }
}

export function formatBusinessOrgCount(
  kpi: MasterDashboardV2OrgCountKpi,
  locale: SupportedLocale,
  t: MasterDashboardTranslate,
): string {
  if (kpi.unknownCount || kpi.value == null) {
    return t('master.dashboard.v2.business.metric.unavailable');
  }
  return formatDashboardInteger(kpi.value, locale, t('master.dashboard.v2.business.metric.unavailable'));
}

function financialKpiReady(displayState: MasterDashboardV2FinancialKpiDisplayState): boolean {
  return displayState === 'READY';
}

export function formatFinancialMoneyKpi(
  kpi: MasterDashboardV2FinancialMoneyKpi | MasterDashboardV2FinancialSimpleMoneyKpi,
  locale: SupportedLocale,
  t: MasterDashboardTranslate,
): string {
  if (!financialKpiReady(kpi.displayState)) {
    return t('master.dashboard.v2.business.metric.unavailable');
  }
  return formatDashboardMoneyFromIsoMinorUnits(
    kpi.minorUnits,
    kpi.currency,
    locale,
    t('master.dashboard.v2.business.metric.unavailable'),
  );
}

export function financialStripeTestWatermark(
  kpi: MasterDashboardV2FinancialMoneyKpi,
  t: MasterDashboardTranslate,
): string | null {
  if (!financialKpiReady(kpi.displayState)) return null;
  if (kpi.stripeEnvironment !== 'TEST') return null;
  return t('master.dashboard.v2.business.financial.testWatermark');
}