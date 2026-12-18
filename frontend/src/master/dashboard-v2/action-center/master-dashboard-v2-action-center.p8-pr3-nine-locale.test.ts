import { describe, expect, it } from 'vitest';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../../../i18n/locales';
import { masterDashboardP8Pr3KeysEn } from '../../../i18n/translations/master-dashboard-p8-pr3-keys';
import { masterDashboardDe } from '../../../i18n/translations/master-dashboard.de';
import { masterDashboardEn } from '../../../i18n/translations/master-dashboard.en';
import { masterDashboardPl } from '../../../i18n/translations/master-dashboard.pl';
import { masterDashboardFr } from '../../../i18n/translations/master-dashboard.fr';
import { masterDashboardCs } from '../../../i18n/translations/master-dashboard.cs';
import { masterDashboardNl } from '../../../i18n/translations/master-dashboard.nl';
import { masterDashboardEs } from '../../../i18n/translations/master-dashboard.es';
import { masterDashboardTr } from '../../../i18n/translations/master-dashboard.tr';
import { masterDashboardIt } from '../../../i18n/translations/master-dashboard.it';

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

const KEYS = Object.keys(masterDashboardP8Pr3KeysEn);

describe('master-dashboard-v2-action-center P8-PR3 nine-locale keys', () => {
  it('every P8-PR3 action center key exists in all 9 locales with non-empty copy', () => {
    for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
      const dict = byLocale[locale];
      for (const key of KEYS) {
        const value = dict[key as keyof typeof dict];
        expect(value, `${locale}:${key}`).toBeTruthy();
        expect(String(value).trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
    }
  });
});