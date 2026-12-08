import { describe, expect, it } from 'vitest';
import { OFFICIAL_PRODUCT_LOCALE_CODES, type SupportedLocale } from '../../i18n/locales';
import {
  formatDashboardElapsedDuration,
  formatDashboardInteger,
  formatDashboardMoneyFromIsoMinorUnits,
  formatDashboardMrrMagnitude,
  formatDashboardObservationDateTime,
  formatDashboardPercentWholeUnits,
  formatDashboardRelativeSince,
  isDashboardIso4217Currency,
} from './master-dashboard-format';

const UNAVAILABLE = '—';
const NOW = Date.parse('2026-06-15T12:00:00.000Z');

const NINE_LOCALE_INTEGERS: Record<SupportedLocale, string> = {
  de: '1.234.567',
  en: '1,234,567',
  pl: '1\u00a0234\u00a0567',
  fr: '1\u202f234\u202f567',
  cs: '1\u00a0234\u00a0567',
  nl: '1.234.567',
  es: '1.234.567',
  tr: '1.234.567',
  it: '1.234.567',
};

describe('P2C.2 — master dashboard Intl formatters (correctness seal)', () => {
  it('FMT02 — exact integer formatting for all nine locales', () => {
    for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
      expect(formatDashboardInteger(1_234_567, locale, UNAVAILABLE)).toBe(NINE_LOCALE_INTEGERS[locale]);
    }
  });

  it('FMT03 — Intl percent whole-units (no double scaling); FR and TR conventions', () => {
    const fr = formatDashboardPercentWholeUnits(1.5, 'fr', UNAVAILABLE);
    const tr = formatDashboardPercentWholeUnits(1.5, 'tr', UNAVAILABLE);
    expect(fr).toMatch(/1,5\s*%/);
    expect(tr).toMatch(/%1,5/);
    expect(formatDashboardPercentWholeUnits(null, 'en', UNAVAILABLE)).toBe(UNAVAILABLE);
  });

  it('FMT04/FMT10 — DST boundary via explicit timeZone (Europe/Berlin spring forward)', () => {
    const before = formatDashboardObservationDateTime('2026-03-29T00:30:00.000Z', 'de', UNAVAILABLE, {
      timeZone: 'Europe/Berlin',
    });
    const after = formatDashboardObservationDateTime('2026-03-29T01:30:00.000Z', 'de', UNAVAILABLE, {
      timeZone: 'Europe/Berlin',
    });
    expect(before).toContain('01:30');
    expect(after).toContain('03:30');
    expect(
      formatDashboardObservationDateTime('2026-03-29T01:30:00.000Z', 'de', UNAVAILABLE, { timeZone: 'UTC' }),
    ).not.toBe(after);
  });

  it('FMT05 — elapsed duration is not relative-time phrasing', () => {
    const iso = new Date(NOW - 125 * 60 * 1000).toISOString();
    const duration = formatDashboardElapsedDuration(
      iso,
      'en',
      {
        minutes: (c) => `${c} min`,
        hours: (c) => `${c} h`,
        days: (c) => `${c} d`,
      },
      UNAVAILABLE,
      { nowMs: NOW },
    );
    const relative = formatDashboardRelativeSince(iso, 'en', UNAVAILABLE, 'now', { nowMs: NOW });
    expect(duration).toBe('2 h');
    expect(relative.toLowerCase()).toContain('ago');
    expect(duration).not.toContain('ago');
  });

  it('FMT06/FMT07 — ISO 4217 minor units per currency; reject ZZZ', () => {
    expect(isDashboardIso4217Currency('ZZZ')).toBe(false);
    expect(isDashboardIso4217Currency('EUR')).toBe(true);
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, 'EUR', 'de', UNAVAILABLE)).toMatch(/19,99/);
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, 'USD', 'en', UNAVAILABLE)).toMatch(/19.99/);
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, 'JPY', 'en', UNAVAILABLE)).toMatch(/1,999/);
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, 'JPY', 'en', UNAVAILABLE)).not.toContain('.');
    expect(formatDashboardMoneyFromIsoMinorUnits(1500, 'KWD', 'en', UNAVAILABLE)).toMatch(/1\.500/);
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, 'ZZZ', 'de', UNAVAILABLE)).toBe(UNAVAILABLE);
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, undefined, 'de', UNAVAILABLE)).toBe(UNAVAILABLE);
  });

  it('FMT08 — zero vs unavailable; MRR never implied currency', () => {
    expect(formatDashboardInteger(0, 'en', UNAVAILABLE)).toBe('0');
    expect(formatDashboardInteger(null, 'en', UNAVAILABLE)).toBe(UNAVAILABLE);
    expect(formatDashboardMrrMagnitude(0, false, 'en', UNAVAILABLE)).toBe('0');
    expect(formatDashboardMrrMagnitude(1250, false, 'de', UNAVAILABLE)).toBe('1.250');
    expect(formatDashboardMrrMagnitude(1250, false, 'de', UNAVAILABLE)).not.toMatch(/€/);
  });

  it('FMT09 — invalid temporal inputs fail closed', () => {
    expect(formatDashboardObservationDateTime('not-a-date', 'en', UNAVAILABLE)).toBe(UNAVAILABLE);
    expect(formatDashboardRelativeSince('not-a-date', 'en', UNAVAILABLE, 'now', { nowMs: NOW })).toBe(
      UNAVAILABLE,
    );
    expect(
      formatDashboardElapsedDuration(
        'invalid',
        'en',
        { minutes: (c) => c, hours: (c) => c, days: (c) => c },
        UNAVAILABLE,
        { nowMs: NOW },
      ),
    ).toBe(UNAVAILABLE);
  });
});