import type { Prisma } from '@prisma/client';
import type { OrganizationDuplicateCheckNormalizedSignals } from './utils/organizations-entity-resolution-normalize';

/** Fixed Phase A prefetch bound (no runtime env). */
export const ORG_DUPLICATE_CHECK_PREFETCH_LIMIT = 500;

/**
 * Tests may temporarily override the prefetch limit; reset to `null` in `afterEach`.
 * Not read from `process.env`.
 */
let orgDuplicateCheckPrefetchLimitForTests: number | null = null;

export function orgDuplicateCheckPrefetchLimit(): number {
  return orgDuplicateCheckPrefetchLimitForTests ?? ORG_DUPLICATE_CHECK_PREFETCH_LIMIT;
}

/** Test-only prefetch limit override (reset to `null` after use). */
export function setOrgDuplicateCheckPrefetchLimitForTests(value: number | null): void {
  orgDuplicateCheckPrefetchLimitForTests = value;
}

export type OrgDuplicateCheckPrefetchRawRecall = {
  legalCompanyName?: string | null;
  companyName?: string | null;
  vatId?: string | null;
  taxId?: string | null;
  phone?: string | null;
};

function insensitiveContains(value: string): Prisma.StringFilter {
  return { contains: value, mode: 'insensitive' };
}

function foldDiacriticsAscii(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
}

function uniqueNonEmpty(values: string[], minLen = 3, max = 14): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const t = v.trim();
    if (t.length < minLen || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
    if (out.length >= max) break;
  }
  return out;
}

/** Recall-safe VAT/tax needles for formatted DB values (spaces, punctuation). */
export function identifierRecallNeedles(normalized: string, raw?: string | null): string[] {
  const needles: string[] = [];
  if (raw?.trim()) needles.push(raw.trim());
  if (normalized) needles.push(normalized);
  const digits = normalized.replace(/\D/g, '');
  const letters = normalized.replace(/[^A-Za-z]/g, '').toUpperCase();
  if (digits) needles.push(digits);
  if (digits.length >= 6) {
    needles.push(digits.slice(-10));
    needles.push(digits.slice(-8));
    const groups: string[] = [];
    for (let i = 0; i < digits.length; i += 3) {
      groups.push(digits.slice(i, i + 3));
    }
    needles.push(groups.join(' '));
    needles.push(groups.join('/'));
    if (letters) {
      needles.push(`${letters} ${groups.join(' ')}`);
      needles.push(`${letters}/${groups.join('/')}`);
    }
  }
  if (raw?.trim()) {
    const rawDigits = raw.replace(/\D/g, '');
    if (rawDigits && rawDigits !== digits) needles.push(rawDigits);
  }
  return uniqueNonEmpty(needles, 4);
}

/** Recall-safe phone needles for national formatting in DB. */
export function phoneRecallNeedles(phoneE164Normalized: string, rawPhone?: string | null): string[] {
  const needles: string[] = [];
  if (rawPhone?.trim()) needles.push(rawPhone.trim());
  const digits = phoneE164Normalized.replace(/\D/g, '');
  if (digits.length >= 6) {
    needles.push(digits);
    needles.push(digits.slice(-10));
    needles.push(digits.slice(-8));
  }
  if (digits.startsWith('49') && digits.length > 4) {
    const local = `0${digits.slice(2)}`;
    needles.push(local);
    if (local.length >= 6) {
      needles.push(`${local.slice(0, 3)} ${local.slice(3)}`);
      needles.push(`${local.slice(0, 4)} ${local.slice(4)}`);
    }
  }
  return uniqueNonEmpty(needles, 6);
}

/** Legal/company name tokens from normalized + raw (umlaut/diacritic recall). */
export function legalNameRecallTokens(
  legalNameNormalized: string,
  raw?: OrgDuplicateCheckPrefetchRawRecall,
): string[] {
  const tokens: string[] = [];
  const pushFrom = (source: string | null | undefined) => {
    if (!source?.trim()) return;
    const parts = source.trim().replace(/[.,]/g, ' ').split(/\s+/).filter(Boolean);
    for (const part of parts) {
      if (part.length < 3) continue;
      tokens.push(part);
      const folded = foldDiacriticsAscii(part);
      if (folded.length >= 3) tokens.push(folded);
      if (folded.includes('ue')) tokens.push(folded.replace(/ue/g, 'ü'));
      if (folded.includes('ae')) tokens.push(folded.replace(/ae/g, 'ä'));
      if (folded.includes('oe')) tokens.push(folded.replace(/oe/g, 'ö'));
    }
  };
  for (const t of legalNameNormalized.split(/\s+/).filter((x) => x.length >= 3)) {
    tokens.push(t);
  }
  pushFrom(raw?.legalCompanyName);
  pushFrom(raw?.companyName);
  return uniqueNonEmpty(
    tokens.sort((a, b) => b.length - a.length),
    3,
    10,
  );
}

function identifierMatchClauses(
  normalized: string,
  fields: Array<'vatId' | 'taxId' | 'taxNumber'>,
  raw?: string | null,
): Prisma.OrganizationWhereInput[] {
  const clauses: Prisma.OrganizationWhereInput[] = [];
  for (const needle of identifierRecallNeedles(normalized, raw)) {
    for (const field of fields) {
      clauses.push({ [field]: insensitiveContains(needle) });
    }
  }
  return clauses;
}

function legalNameMatchClauses(
  legalNameNormalized: string,
  raw?: OrgDuplicateCheckPrefetchRawRecall,
): Prisma.OrganizationWhereInput[] {
  const clauses: Prisma.OrganizationWhereInput[] = [];
  for (const token of legalNameRecallTokens(legalNameNormalized, raw)) {
    clauses.push({ companyName: insensitiveContains(token) });
    clauses.push({ legalCompanyName: insensitiveContains(token) });
  }
  return clauses;
}

function domainMatchClauses(domainNormalized: string): Prisma.OrganizationWhereInput[] {
  if (!domainNormalized) return [];
  return [
    { website: insensitiveContains(domainNormalized) },
    { email: insensitiveContains(domainNormalized) },
  ];
}

function phoneMatchClauses(phoneE164Normalized: string, rawPhone?: string | null): Prisma.OrganizationWhereInput[] {
  const clauses: Prisma.OrganizationWhereInput[] = [];
  for (const needle of phoneRecallNeedles(phoneE164Normalized, rawPhone)) {
    clauses.push({ phone: insensitiveContains(needle) });
  }
  return clauses;
}

function addressMatchClauses(addressNormalized: string): Prisma.OrganizationWhereInput[] {
  const parts = addressNormalized.split('|').filter(Boolean);
  const clauses: Prisma.OrganizationWhereInput[] = [];
  const postal = parts.find((p) => /^\d{3,}$/.test(p));
  if (postal) {
    clauses.push({ zip: insensitiveContains(postal) });
  }
  const city = parts.find((p) => p.length >= 3 && !/^\d+$/.test(p));
  if (city) {
    clauses.push({ city: insensitiveContains(city) });
    clauses.push({ address: insensitiveContains(city) });
    const foldedCity = foldDiacriticsAscii(city);
    if (foldedCity !== city.toLowerCase()) {
      clauses.push({ city: insensitiveContains(foldedCity) });
    }
  }
  return clauses;
}

/**
 * Build OR clauses that narrow candidates using incoming signals (Phase A — recall-safe contains).
 */
export function buildSignalScopedPrefetchOrClauses(
  incoming: OrganizationDuplicateCheckNormalizedSignals,
  raw?: OrgDuplicateCheckPrefetchRawRecall,
): Prisma.OrganizationWhereInput[] {
  const orClauses: Prisma.OrganizationWhereInput[] = [];

  if (incoming.vatIdNormalized) {
    orClauses.push(...identifierMatchClauses(incoming.vatIdNormalized, ['vatId'], raw?.vatId));
  }
  if (incoming.taxIdNormalized) {
    orClauses.push(
      ...identifierMatchClauses(incoming.taxIdNormalized, ['taxId', 'taxNumber'], raw?.taxId),
    );
  }
  if (incoming.domainNormalized) {
    orClauses.push(...domainMatchClauses(incoming.domainNormalized));
  }
  if (incoming.legalNameNormalized) {
    orClauses.push(...legalNameMatchClauses(incoming.legalNameNormalized, raw));
  }
  if (incoming.phoneE164Normalized) {
    orClauses.push(...phoneMatchClauses(incoming.phoneE164Normalized, raw?.phone));
  }
  if (incoming.addressNormalized) {
    orClauses.push(...addressMatchClauses(incoming.addressNormalized));
  }

  return orClauses;
}

export function applyPrefetchTruncationFailClosed<
  T extends { outcome: 'MATCH_UNIQUE' | 'MATCH_AMBIGUOUS' | 'NO_MATCH'; prefetchTruncated?: boolean },
>(result: T, truncated: boolean): T {
  if (!truncated) {
    return { ...result, prefetchTruncated: false };
  }
  const outcome =
    result.outcome === 'NO_MATCH' || result.outcome === 'MATCH_UNIQUE'
      ? 'MATCH_AMBIGUOUS'
      : result.outcome;
  return { ...result, prefetchTruncated: true, outcome };
}