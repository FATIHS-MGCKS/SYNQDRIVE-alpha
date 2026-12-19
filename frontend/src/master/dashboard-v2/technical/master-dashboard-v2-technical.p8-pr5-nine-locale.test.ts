import { describe, expect, it } from 'vitest';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../../../i18n/locales';
import { masterDashboardP8Pr5KeysEn } from '../../../i18n/translations/master-dashboard-p8-pr5-keys';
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

const KEYS = Object.keys(masterDashboardP8Pr5KeysEn);

describe('master-dashboard-v2-technical P8-PR5 nine-locale keys', () => {
  it('every P8-PR5 technical key exists in all 9 locales', () => {
    for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
      const dict = byLocale[locale];
      for (const key of KEYS) {
        const value = dict[key as keyof typeof dict];
        expect(value, `${locale}:${key}`).toBeTruthy();
      }
    }
  });
});