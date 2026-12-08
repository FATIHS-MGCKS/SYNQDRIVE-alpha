import { describe, expect, it } from 'vitest';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../../i18n/locales';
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
import { TONE_CHIP, chipClassForTone, type StatusTone } from '../../components/patterns/status-utils';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoFrontendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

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

const STATUS_TONES: StatusTone[] = [
  'success',
  'watch',
  'warning',
  'critical',
  'info',
  'neutral',
  'ai',
  'noData',
];

function wcagTextContrastRequirement(fontSizePx: number, fontWeight: number): number {
  const bold = fontWeight >= 700;
  const largeText = fontSizePx >= 24 || (fontSizePx >= 18.67 && bold);
  return largeText ? 3 : 4.5;
}

describe('P2C.4 — dashboard contrast governance (unit)', () => {
  it('AX04/AX05 — WCAG text thresholds (24px normal, 18.67px bold)', () => {
    expect(wcagTextContrastRequirement(14, 600)).toBe(4.5);
    expect(wcagTextContrastRequirement(18, 700)).toBe(4.5);
    expect(wcagTextContrastRequirement(18.67, 700)).toBe(3);
    expect(wcagTextContrastRequirement(24, 400)).toBe(3);
  });
  it('AX13 — P2C.3 status/a11y keys non-empty in all nine locales', () => {
    for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
      const dict = byLocale[locale];
      for (const key of MASTER_DASHBOARD_P2C3_KEY_LIST) {
        const value = dict[key as keyof typeof dict];
        expect(value, `${locale}:${key} undefined`).toBeDefined();
        expect(String(value).trim().length, `${locale}:${key} empty`).toBeGreaterThan(1);
      }
    }
  });

  it('AX15 — shared status chip vocabulary still maps to sq-chip-* tokens', () => {
    for (const tone of STATUS_TONES) {
      const cls = chipClassForTone(tone);
      expect(cls).toMatch(/^sq-chip-/);
      expect(TONE_CHIP[tone]).toBe(cls);
    }
    expect(Object.keys(TONE_CHIP)).toHaveLength(8);
  });

  it('AX15 — rental + master consumers still reference canonical sq-chip / sq-tone classes', () => {
    const rentalHealth = fs.readFileSync(
      path.join(repoFrontendRoot, 'src/rental/lib/rental-health-status.ts'),
      'utf8',
    );
    const statusPatterns = fs.readFileSync(
      path.join(repoFrontendRoot, 'src/components/patterns/status-utils.ts'),
      'utf8',
    );
    for (const tone of STATUS_TONES) {
      expect(rentalHealth).toContain(TONE_CHIP[tone]);
      expect(chipClassForTone(tone)).toBe(TONE_CHIP[tone]);
      expect(statusPatterns).toContain(TONE_CHIP[tone]);
    }
    expect(rentalHealth).toMatch(/sq-tone-/);
  });
});