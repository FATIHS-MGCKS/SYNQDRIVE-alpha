/**
 * Master Dashboard P2C.2 — locale-aware Intl formatters (OD-P2C-02).
 * Scoped to Master Dashboard + dashboard-adjacent master admin surfaces that
 * share the same operational snapshot semantics. Does not replace global
 * `format-utils.ts` consumers outside this scope.
 */
import { getFormattingLocale, type SupportedLocale } from '../../i18n/locales';

const ISO_4217 = /^[A-Z]{3}$/;

export type DashboardFormatOptions = {
  /** When set, observation timestamps use this IANA zone (never derived from language). */
  timeZone?: string;
  /** Reference clock for relative/duration formatters (tests); defaults to `Date.now()`. */
  nowMs?: number;
};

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

/** Rates are whole-percent units (e.g. 1.5 means 1.5%). Returns numeric text only (copy supplies % where needed). */
export function formatDashboardPercentRate(
  ratePercent: number | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
): string {
  return formatDashboardDecimal(ratePercent, locale, unavailable, { min: 0, max: 2 });
}

/**
 * Explicit ISO 4217 currency only. Never defaults unknown currency to EUR.
 * `minorUnits` are sub-unit integers (cents).
 */
export function formatDashboardCurrencyMinorUnits(
  minorUnits: number | null | undefined,
  currency: string | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
): string {
  if (minorUnits == null || !Number.isFinite(minorUnits)) return unavailable;
  const code = currency?.trim().toUpperCase() ?? '';
  if (!ISO_4217.test(code)) return unavailable;
  try {
    return new Intl.NumberFormat(getFormattingLocale(locale), {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(minorUnits / 100);
  } catch {
    return unavailable;
  }
}

/** MRR snapshot has no currency metadata on the DTO — display locale-aware magnitude without currency symbol. */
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

function relativeTimeFormat(
  iso: string | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
  options?: DashboardFormatOptions,
): string | null {
  const then = parseDashboardSourceInstant(iso);
  if (then == null) return unavailable;
  const now = options?.nowMs ?? Date.now();
  const diffSec = Math.round((then - now) / 1000);
  if (!Number.isFinite(diffSec)) return unavailable;
  if (diffSec > 0) return null;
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

/** Elapsed time since a source-attested instant (Intl.RelativeTimeFormat). */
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
  const formatted = relativeTimeFormat(iso, locale, unavailable, options);
  return formatted ?? unavailable;
}

/** Elapsed duration from a source instant to reference clock (same Intl rules as relative-since). */
export function formatDashboardDurationSince(
  iso: string | null | undefined,
  locale: SupportedLocale,
  unavailable: string,
  options?: DashboardFormatOptions,
): string {
  return formatDashboardRelativeSince(iso, locale, unavailable, unavailable, {
    ...options,
    nowMs: options?.nowMs ?? Date.now(),
  });
}