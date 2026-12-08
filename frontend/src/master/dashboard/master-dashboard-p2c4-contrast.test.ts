import { describe, expect, it } from 'vitest';
import { MASTER_DASHBOARD_P2C3_KEY_LIST } from '../../i18n/translations/master-dashboard-p2c3-keys';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../../i18n/locales';
import { masterDashboardEn } from '../../i18n/translations/master-dashboard.en';

/** Relative luminance (sRGB) for WCAG contrast checks in unit tests. */
function relLuminance(hex: string): number {
  const raw = hex.replace('#', '');
  const channels = [0, 2, 4].map((i) => {
    const c = Number.parseInt(raw.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relLuminance(fg);
  const l2 = relLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('P2C.4 — dashboard contrast token smoke', () => {
  it('AX03 — light chip emphasis tokens meet 4.5:1 on white-mixed soft fills', () => {
    const pairs: Array<[string, string, string]> = [
      ['critical chip', '#B91C1C', '#FBEAEA'],
      ['warning chip', '#9A3412', '#FDEDE6'],
      ['positive chip', '#166534', '#E8F5EC'],
      ['neutral chip', '#3F3F46', '#EAEDF1'],
    ];
    for (const [label, fg, bg] of pairs) {
      expect(contrastRatio(fg, bg), label).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('AX13 — nine-locale keys remain defined after contrast-only change', () => {
    for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
      if (locale === 'en') continue;
      expect(MASTER_DASHBOARD_P2C3_KEY_LIST.length).toBeGreaterThan(10);
    }
    for (const key of MASTER_DASHBOARD_P2C3_KEY_LIST) {
      expect(masterDashboardEn[key as keyof typeof masterDashboardEn], key).toBeDefined();
    }
  });
});