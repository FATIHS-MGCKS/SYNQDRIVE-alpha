import { describe, expect, it } from 'vitest';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../../i18n/locales';
import { translateKey } from '../../i18n/LanguageContext';
import { MASTER_DASHBOARD_P2C3_KEY_LIST } from '../../i18n/translations/master-dashboard-p2c3-keys';
import { masterDashboardDe } from '../../i18n/translations/master-dashboard.de';
import { masterDashboardEn } from '../../i18n/translations/master-dashboard.en';
import { masterDashboardPl } from '../../i18n/translations/master-dashboard.pl';
import { masterDashboardFr } from '../../i18n/translations/master-dashboard.fr';
import { masterDashboardCs } from '../../i18n/translations/master-dashboard.cs';
import { masterDashboardNl } from '../../i18n/translations/master-dashboard.nl';
import { masterDashboardEs } from '../../i18n/translations/master-dashboard.es';
import { masterDashboardTr } from '../../i18n/translations/master-dashboard.tr';
import { masterDashboardIt } from '../../i18n/translations/master-dashboard.it';
import {
  translateDashboardAttentionReason,
  translateDashboardCanonicalAggregate,
  translateDashboardDomainLevel,
  translateDashboardReadinessCheckStatus,
  translateDashboardSeverity,
  translateDashboardTokenHealth,
} from './master-dashboard-status-presentation';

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

const tEn = (key: string, vars?: Record<string, string | number>) =>
  translateKey('en', key as never, vars).text;

describe('P2C.3 — master dashboard status presentation', () => {
  it('STS03 — P2C.3 keys exist in all nine locales', () => {
    for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
      const dict = byLocale[locale];
      for (const key of MASTER_DASHBOARD_P2C3_KEY_LIST) {
        const value = dict[key as keyof typeof dict];
        expect(String(value).trim().length, `${locale}:${key}`).toBeGreaterThan(1);
      }
    }
  });

  it('STS04/STS05 — unknown enums use localized fallback, not raw tokens', () => {
    expect(translateDashboardSeverity('aliens', tEn)).toBe('Status unavailable');
    expect(translateDashboardDomainLevel('aliens' as 'ok', tEn)).toBe('Status unavailable');
    expect(translateDashboardTokenHealth('NOT_A_REAL_TOKEN_STATE', tEn)).toBe('Status unavailable');
    expect(translateDashboardReadinessCheckStatus('mystery', tEn)).toBe('Status unavailable');
    expect(translateDashboardAttentionReason('CUSTOM_REASON_CODE', tEn)).toBe('Needs attention');
    expect(translateDashboardCanonicalAggregate('BROKEN_AGGREGATE', tEn)).toBe('Status unavailable');
  });

  it('STS02/STS07 — canonical mappings preserve known API tokens', () => {
    expect(translateDashboardDomainLevel('ok', tEn)).toBe('Normal');
    expect(translateDashboardSeverity('critical', tEn)).toBe('Critical');
    expect(translateDashboardTokenHealth('valid', tEn)).toBe('valid');
    expect(translateDashboardCanonicalAggregate('HEALTHY', tEn)).toBe('Healthy');
    expect(translateDashboardCanonicalAggregate('DEGRADED', tEn)).toBe('Degraded');
  });

  it('STS08 — retained presentation keys remain translatable (smoke)', () => {
    const key = 'master.dashboard.retainedSignal.queueMonitoring';
    expect(translateKey('de', key as never).text).not.toBe(translateKey('en', key as never).text);
  });
});