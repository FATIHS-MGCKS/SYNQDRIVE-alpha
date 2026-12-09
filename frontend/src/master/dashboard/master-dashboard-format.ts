/**
 * Master Dashboard P2C.2 — locale-aware Intl formatters (OD-P2C-02).
 * Scoped to Master Dashboard + dashboard-adjacent master admin surfaces that
 * share the same operational snapshot semantics. Does not replace global
 * `format-utils.ts` consumers outside this scope.
 */
import { getFormattingLocale, type SupportedLocale } from '../../i18n/locales';

export type DashboardFormatOptions = {
  /** When set, observation timestamps use this IANA zone (never derived from language). */
  timeZone?: string;
  /** Reference clock for relative/duration formatters (tests); defaults to `Date.now()`. */
  nowMs?: number;
};

export type DashboardElapsedDurationLabels = {
  minutes: (formattedCount: string) => string;
  hours: (formattedCount: string) => string;
  days: (formattedCount: string) => string;
};

const currencySupportedCache = new Set<string>();

function ensureCurrencySupportedCache(): Set<string> {
  if (currencySupportedCache.size === 0 && typeof Intl.supportedValuesOf === 'function') {
    for (const code of Intl.supportedValuesOf('currency')) {
      currencySupportedCache.add(code.toUpperCase());
    }
  }
  return currencySupportedCache;
}

/** @internal Vitest-only — clears memoized `Intl.supportedValuesOf('currency')` membership. */
export function __resetDashboardCurrencySupportedCacheForTests(): void {
  currencySupportedCache.clear();
}

/**
 * Validates ISO 4217 membership using `Intl.supportedValuesOf('currency')` when available.
 * Fail-closed when membership cannot be verified (no `supportedValuesOf` or empty authority list).
 */
export function isDashboardIso4217Currency(currency: string | null | undefined): boolean {
  const code = currency?.trim().toUpperCase() ?? '';
  if (code.length !== 3) return false;
  if (typeof Intl.supportedValuesOf !== 'function') return false;
  const supported = ensureCurrencySupportedCache();
  if (supported.size === 0) return false;
  return supported.has(code);
}

function currencyMinorUnitExponent(currency: string): number {
  return (
    new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2
  );
}

/**
 * Formats integer minor units (Stripe-style) for a verified ISO 4217 currency.
 * Exponent follows currency (EUR/USD ÷100, JPY ÷1, KWD ÷1000). No consumer on
 * operational dashboard DTO today — tested contract for explicit metadata only.
 */
export function formatDashboardMoneyFromIsoMinorUnits(
  minorUnits: number | null | undefined,
  currency: string | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
): string {
  if (minorUnits == null || !Number.isFinite(minorUnits)) return unavailable;
  const code = currency?.trim().toUpperCase() ?? '';
  if (!isDashboardIso4217Currency(code)) return unavailable;
  const exponent = currencyMinorUnitExponent(code);
  const major = minorUnits / 10 ** exponent;
  try {
    return new Intl.NumberFormat(getFormattingLocale(locale), {
      style: 'currency',
      currency: code,
      minimumFractionDigits: exponent,
      maximumFractionDigits: exponent,
    }).format(major);
  } catch {
    return unavailable;
  }
}

export function parseDashboardSourceInstant(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export function formatDashboardInteger(
  value: number | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
): string {
  if (value == null || !Number.isFinite(value)) return unavailable;
  return new Intl.NumberFormat(getFormattingLocale(locale), {
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDashboardDecimal(
  value: number | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
  fractionDigits: { min?: number; max?: number } = { min: 0, max: 2 },
): string {
  if (value == null || !Number.isFinite(value)) return unavailable;
  return new Intl.NumberFormat(getFormattingLocale(locale), {
    minimumFractionDigits: fractionDigits.min ?? 0,
    maximumFractionDigits: fractionDigits.max ?? 2,
  }).format(value);
}

/** Source poll rates use whole-percent units (1.5 === 1.5%). Full Intl percent string (symbol + spacing). */
export function formatDashboardPercentWholeUnits(
  wholePercent: number | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
): string {
  if (wholePercent == null || !Number.isFinite(wholePercent)) return unavailable;
  return new Intl.NumberFormat(getFormattingLocale(locale), {
    style: 'percent',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(wholePercent / 100);
}

/** @deprecated Use formatDashboardPercentWholeUnits */
export const formatDashboardPercentRate = formatDashboardPercentWholeUnits;

/** MRR snapshot has no currency metadata on the DTO — magnitude only, never implied EUR. */
export function formatDashboardMrrMagnitude(
  mrr: number | null | undefined,
  mrrIncomplete: boolean,
  locale: SupportedLocale,
  unavailable: string,
): string {
  if (mrrIncomplete) return unavailable;
  if (mrr == null || !Number.isFinite(mrr)) return unavailable;
  return formatDashboardInteger(Math.round(mrr), locale, unavailable);
}

export function formatDashboardObservationDateTime(
  iso: string | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
  options?: DashboardFormatOptions,
): string {
  const ms = parseDashboardSourceInstant(iso);
  if (ms == null) return unavailable;
  return new Intl.DateTimeFormat(getFormattingLocale(locale), {
    dateStyle: 'medium',
    timeStyle: 'short',
    ...(options?.timeZone ? { timeZone: options.timeZone } : {}),
  }).format(ms);
}

export function formatDashboardObservationDate(
  iso: string | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
  options?: DashboardFormatOptions,
): string {
  const ms = parseDashboardSourceInstant(iso);
  if (ms == null) return unavailable;
  return new Intl.DateTimeFormat(getFormattingLocale(locale), {
    dateStyle: 'medium',
    ...(options?.timeZone ? { timeZone: options.timeZone } : {}),
  }).format(ms);
}

function formatDashboardRelativeTimeFromPastSeconds(
  diffSec: number,
  locale: SupportedLocale,
): string {
  const abs = Math.abs(diffSec);
  const rtf = new Intl.RelativeTimeFormat(getFormattingLocale(locale), { numeric: 'auto' });
  if (abs < 60) return rtf.format(diffSec, 'second');
  const diffMin = Math.round(diffSec / 60);
  if (Math.abs(diffMin) < 60) return rtf.format(diffMin, 'minute');
  const diffHr = Math.round(diffSec / 3600);
  if (Math.abs(diffHr) < 48) return rtf.format(diffHr, 'hour');
  const diffDay = Math.round(diffSec / 86400);
  return rtf.format(diffDay, 'day');
}

/** Relative-time phrasing (e.g. “5 minutes ago”) from a source-attested instant. */
export function formatDashboardRelativeSince(
  iso: string | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
  justNowLabel: string,
  options?: DashboardFormatOptions,
): string {
  if (!iso) return unavailable;
  const then = parseDashboardSourceInstant(iso);
  if (then == null) return unavailable;
  const now = options?.nowMs ?? Date.now();
  if (then > now) return justNowLabel;
  const diffSec = Math.round((then - now) / 1000);
  if (!Number.isFinite(diffSec)) return unavailable;
  return formatDashboardRelativeTimeFromPastSeconds(diffSec, locale);
}

/** Elapsed span (no “ago” / relative tense) for incident duration copy. */
export function formatDashboardElapsedDuration(
  iso: string | null | undefined,
  locale: SupportedLocale,
  labels: DashboardElapsedDurationLabels,
  unavailable: string,
  options?: DashboardFormatOptions,
): string {
  const then = parseDashboardSourceInstant(iso);
  if (then == null) return unavailable;
  const now = options?.nowMs ?? Date.now();
  const diffMs = Math.max(0, now - then);
  const min = Math.floor(diffMs / 60000);
  if (min < 60) {
    return labels.minutes(formatDashboardInteger(min, locale, unavailable));
  }
  const h = Math.floor(min / 60);
  if (h < 48) {
    return labels.hours(formatDashboardInteger(h, locale, unavailable));
  }
  return labels.days(formatDashboardInteger(Math.floor(h / 24), locale, unavailable));
}

/** @deprecated alias — use formatDashboardElapsedDuration with labels */
export function formatDashboardDurationSince(
  iso: string | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
  options?: DashboardFormatOptions,
): string {
  return formatDashboardElapsedDuration(
    iso,
    locale,
    {
      minutes: (c) => `${c} min`,
      hours: (c) => `${c} h`,
      days: (c) => `${c} d`,
    },
    unavailable,
    options,
  );
}