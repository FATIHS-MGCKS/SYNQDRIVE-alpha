import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  __resetDashboardCurrencySupportedCacheForTests,
  formatDashboardMoneyFromIsoMinorUnits,
  isDashboardIso4217Currency,
} from './master-dashboard-format';

const UNAVAILABLE = '—';

describe('P2C.2 — dashboard currency validation (fail-closed)', () => {
  afterEach(() => {
    __resetDashboardCurrencySupportedCacheForTests();
    vi.restoreAllMocks();
  });

  it('CUR01 — rejects unsupported codes when authoritative list is populated', () => {
    expect(isDashboardIso4217Currency('ZZZ')).toBe(false);
    expect(isDashboardIso4217Currency('ABC')).toBe(false);
    expect(isDashboardIso4217Currency('EUR')).toBe(true);
  });

  it('CUR02 — fail-closed when Intl.supportedValuesOf is unavailable (cold cache)', () => {
    const descriptor = Object.getOwnPropertyDescriptor(Intl, 'supportedValuesOf');
    Object.defineProperty(Intl, 'supportedValuesOf', {
      configurable: true,
      value: undefined,
    });
    __resetDashboardCurrencySupportedCacheForTests();

    expect(isDashboardIso4217Currency('EUR')).toBe(false);
    expect(isDashboardIso4217Currency('ZZZ')).toBe(false);
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, 'EUR', 'de', UNAVAILABLE)).toBe(UNAVAILABLE);

    if (descriptor) {
      Object.defineProperty(Intl, 'supportedValuesOf', descriptor);
    } else {
      // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
      delete (Intl as { supportedValuesOf?: typeof Intl.supportedValuesOf }).supportedValuesOf;
    }
  });

  it('CUR03 — fail-closed when supportedValuesOf returns an empty currency list', () => {
    vi.spyOn(Intl, 'supportedValuesOf').mockImplementation(() => []);
    __resetDashboardCurrencySupportedCacheForTests();

    expect(isDashboardIso4217Currency('EUR')).toBe(false);
    expect(formatDashboardMoneyFromIsoMinorUnits(100, 'USD', 'en', UNAVAILABLE)).toBe(UNAVAILABLE);
  });

  it('CUR04 — supported EUR/USD/JPY/KWD minor-unit formatting', () => {
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, 'EUR', 'de', UNAVAILABLE)).toMatch(/19,99/);
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, 'USD', 'en', UNAVAILABLE)).toMatch(/19.99/);
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, 'JPY', 'en', UNAVAILABLE)).toMatch(/1,999/);
    expect(formatDashboardMoneyFromIsoMinorUnits(1500, 'KWD', 'en', UNAVAILABLE)).toMatch(/1\.500/);
  });

  it('CUR05 — missing currency metadata returns unavailable', () => {
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, null, 'de', UNAVAILABLE)).toBe(UNAVAILABLE);
    expect(formatDashboardMoneyFromIsoMinorUnits(1999, undefined, 'de', UNAVAILABLE)).toBe(UNAVAILABLE);
    expect(formatDashboardMoneyFromIsoMinorUnits(null, 'EUR', 'de', UNAVAILABLE)).toBe(UNAVAILABLE);
  });
});