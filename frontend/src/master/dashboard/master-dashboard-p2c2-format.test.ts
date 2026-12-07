import { describe, expect, it } from 'vitest';
import { OFFICIAL_PRODUCT_LOCALE_CODES } from '../../i18n/locales';
import {
  formatDashboardCurrencyMinorUnits,
  formatDashboardDecimal,
  formatDashboardInteger,
  formatDashboardMrrMagnitude,
  formatDashboardObservationDateTime,
  formatDashboardPercentRate,
  formatDashboardRelativeSince,
} from './master-dashboard-format';

const UNAVAILABLE = '—';
const NOW = Date.parse('2026-06-15T12:00:00.000Z');

describe('P2C.2 — master dashboard Intl formatters', () => {
  it('FMT02 — nine-locale integer formatting differs by locale conventions', () => {
    const value = 1234567;
    const samples = OFFICIAL_PRODUCT_LOCALE_CODES.map((locale) =>
      formatDashboardInteger(value, locale, UNAVAILABLE),
    );
    expect(new Set(samples).size).toBeGreaterThan(1);
    for (const locale of OFFICIAL_PRODUCT_LOCALE_CODES) {
      expect(formatDashboardInteger(value, locale, UNAVAILABLE)).toMatch(/1/);
    }
  });

  it('FMT03 — decimal and percent rate formatting', () => {
    expect(formatDashboardDecimal(1234.5, 'de', UNAVAILABLE)).toContain('1');
    expect(formatDashboardPercentRate(1.5, 'en', UNAVAILABLE)).toBe('1.5');
    expect(formatDashboardPercentRate(null, 'en', UNAVAILABLE)).toBe(UNAVAILABLE);
  });

  it('FMT04/FMT10 — observation datetime respects explicit timeZone (DST boundary)', () => {
    const iso = '2026-03-29T00:30:00.000Z';
    const berlin = formatDashboardObservationDateTime(iso, 'de', UNAVAILABLE, {
      timeZone: 'Europe/Berlin',
    });
    const utc = formatDashboardObservationDateTime(iso, 'de', UNAVAILABLE, { timeZone: 'UTC' });
    expect(berlin).not.toBe(utc);
    expect(berlin.length).toBeGreaterThan(4);
  });

  it('FMT05/FMT11 — relative since uses Intl and switches with locale', () => {
    const iso = new Date(NOW - 5 * 60 * 1000).toISOString();
    const de = formatDashboardRelativeSince(iso, 'de', UNAVAILABLE, 'now', { nowMs: NOW });
    const en = formatDashboardRelativeSince(iso, 'en', UNAVAILABLE, 'now', { nowMs: NOW });
    expect(de).not.toBe(en);
    expect(de.length).toBeGreaterThan(2);
  });

  it('FMT06/FMT07 — currency requires explicit ISO code; never assumes EUR', () => {
    expect(formatDashboardCurrencyMinorUnits(1999, 'EUR', 'de', UNAVAILABLE)).toMatch(/€/);
    expect(formatDashboardCurrencyMinorUnits(1999, 'USD', 'en', UNAVAILABLE)).toMatch(/\$/);
    expect(formatDashboardCurrencyMinorUnits(1999, undefined, 'de', UNAVAILABLE)).toBe(UNAVAILABLE);
    expect(formatDashboardCurrencyMinorUnits(1999, 'EURO', 'de', UNAVAILABLE)).toBe(UNAVAILABLE);
  });

  it('FMT08 — zero preserved distinct from unavailable', () => {
    expect(formatDashboardInteger(0, 'en', UNAVAILABLE)).toBe('0');
    expect(formatDashboardInteger(null, 'en', UNAVAILABLE)).toBe(UNAVAILABLE);
    expect(formatDashboardMrrMagnitude(0, false, 'en', UNAVAILABLE)).toBe('0');
    expect(formatDashboardMrrMagnitude(null, false, 'en', UNAVAILABLE)).toBe(UNAVAILABLE);
    expect(formatDashboardMrrMagnitude(100, true, 'en', UNAVAILABLE)).toBe(UNAVAILABLE);
  });

  it('FMT09 — invalid instants fail closed to unavailable', () => {
    expect(formatDashboardObservationDateTime('not-a-date', 'en', UNAVAILABLE)).toBe(UNAVAILABLE);
    expect(formatDashboardRelativeSince('not-a-date', 'en', UNAVAILABLE, 'now', { nowMs: NOW })).toBe(
      UNAVAILABLE,
    );
  });
});