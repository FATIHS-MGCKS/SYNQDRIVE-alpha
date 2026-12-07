import { describe, expect, it } from 'vitest';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../../i18n/locales';
import { MASTER_DASHBOARD_P2C1_KEY_LIST } from '../../i18n/translations/master-dashboard-p2c1-keys';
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

/** Punctuation-only placeholders (em dash) are valid consumer copy. */
const P2C1_SINGLE_GRAPHEME_KEYS = new Set(['master.dashboard.relative.unavailable']);

describe('P2C.1 — nine-locale master dashboard copy parity', () => {
  it('LOC03 — every P2C.1 key exists in all 9 locales with non-empty copy', () => {
    for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
      const dict = byLocale[locale];
      for (const key of MASTER_DASHBOARD_P2C1_KEY_LIST) {
        const value = dict[key as keyof typeof dict];
        expect(value, `${locale}:${key}`).toBeTruthy();
        const len = String(value).trim().length;
        const minLen = P2C1_SINGLE_GRAPHEME_KEYS.has(key) ? 1 : 2;
        expect(len, `${locale}:${key}`).toBeGreaterThanOrEqual(minLen);
      }
    }
  });
});