import { describe, expect, it } from 'vitest';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../../i18n/locales';
import { masterDashboardDe } from '../../i18n/translations/master-dashboard.de';
import { masterDashboardEn } from '../../i18n/translations/master-dashboard.en';
import { masterDashboardPl } from '../../i18n/translations/master-dashboard.pl';
import { masterDashboardFr } from '../../i18n/translations/master-dashboard.fr';
import { masterDashboardCs } from '../../i18n/translations/master-dashboard.cs';
import { masterDashboardNl } from '../../i18n/translations/master-dashboard.nl';
import { masterDashboardEs } from '../../i18n/translations/master-dashboard.es';
import { masterDashboardTr } from '../../i18n/translations/master-dashboard.tr';
import { masterDashboardIt } from '../../i18n/translations/master-dashboard.it';

const MASTER_DASHBOARD_ERROR_KEYS = [
  'master.dashboard.error.module.dependency_timeout',
  'master.dashboard.error.module.dependency_admission_unavailable',
  'master.dashboard.error.module.dependency_unavailable',
  'master.dashboard.error.module.dependency_cancelled',
  'master.dashboard.error.module.internal_unavailable',
  'master.dashboard.operationalFetchUnavailable',
] as const;

const byLocale = {
  de: masterDashboardDe,
  en: masterDashboardEn,
  pl: masterDashboardPl,
  fr: masterDashboardFr,
  cs: masterDashboardCs,
  nl: masterDashboardNl,
  es: masterDashboardEs,
  tr: masterDashboardTr,
  it: masterDashboardIt,
} as const;

describe('SEC13 — nine-locale master dashboard error presentation keys', () => {
  it('every supported locale defines P2B4 module error keys with non-empty copy', () => {
    for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
      const dict = byLocale[locale];
      for (const key of MASTER_DASHBOARD_ERROR_KEYS) {
        const value = dict[key];
        expect(value, `${locale}:${key}`).toBeTruthy();
        expect(value.length).toBeGreaterThan(3);
      }
    }
  });
});