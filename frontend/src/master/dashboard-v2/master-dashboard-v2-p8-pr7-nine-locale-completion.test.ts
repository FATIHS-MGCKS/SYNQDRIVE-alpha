import { describe, expect, it } from 'vitest';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../../i18n/locales';
import { masterDashboardP8Pr1KeysEn } from '../../i18n/translations/master-dashboard-p8-pr1-keys';
import { masterDashboardP8Pr2KeysEn } from '../../i18n/translations/master-dashboard-p8-pr2-keys';
import { masterDashboardP8Pr3KeysEn } from '../../i18n/translations/master-dashboard-p8-pr3-keys';
import { masterDashboardP8Pr4KeysEn } from '../../i18n/translations/master-dashboard-p8-pr4-keys';
import { masterDashboardP8Pr5KeysEn } from '../../i18n/translations/master-dashboard-p8-pr5-keys';
import { masterDashboardP8Pr6KeysEn } from '../../i18n/translations/master-dashboard-p8-pr6-keys';
import { masterDashboardDe } from '../../i18n/translations/master-dashboard.de';
import { masterDashboardEn } from '../../i18n/translations/master-dashboard.en';
import { masterDashboardPl } from '../../i18n/translations/master-dashboard.pl';
import { masterDashboardFr } from '../../i18n/translations/master-dashboard.fr';
import { masterDashboardCs } from '../../i18n/translations/master-dashboard.cs';
import { masterDashboardNl } from '../../i18n/translations/master-dashboard.nl';
import { masterDashboardEs } from '../../i18n/translations/master-dashboard.es';
import { masterDashboardTr } from '../../i18n/translations/master-dashboard.tr';
import { masterDashboardIt } from '../../i18n/translations/master-dashboard.it';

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

const ALL_P8_KEYS = [
  ...Object.keys(masterDashboardP8Pr1KeysEn),
  ...Object.keys(masterDashboardP8Pr2KeysEn),
  ...Object.keys(masterDashboardP8Pr3KeysEn),
  ...Object.keys(masterDashboardP8Pr4KeysEn),
  ...Object.keys(masterDashboardP8Pr5KeysEn),
  ...Object.keys(masterDashboardP8Pr6KeysEn),
];

describe('P8-I18N-01 — P8-PR7 nine-locale completion (P8-PR1..PR6 keys)', () => {
  it('every P8 dashboard v2 key exists in all 9 locales with non-empty copy', () => {
    const uniqueKeys = [...new Set(ALL_P8_KEYS)];
    for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
      const dict = byLocale[locale];
      for (const key of uniqueKeys) {
        const value = dict[key as keyof typeof dict];
        expect(value, `${locale}:${key}`).toBeTruthy();
        expect(String(value).trim().length, `${locale}:${key}`).toBeGreaterThan(0);
      }
    }
  });
});