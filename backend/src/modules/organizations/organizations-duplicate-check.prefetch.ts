import type { Prisma } from '@prisma/client';
import type { OrganizationDuplicateCheckNormalizedSignals } from './utils/organizations-entity-resolution-normalize';

export const DEFAULT_ORG_DUPLICATE_CHECK_PREFETCH_LIMIT = 500;

export function resolveOrgDuplicateCheckPrefetchLimit(): number {
  const raw = process.env.ORG_DUPLICATE_CHECK_PREFETCH_LIMIT?.trim();
  if (raw && /^\d+$/.test(raw)) {
    return Math.max(1, Math.min(5000, parseInt(raw, 10)));
  }
  return DEFAULT_ORG_DUPLICATE_CHECK_PREFETCH_LIMIT;
}

function insensitiveContains(value: string): Prisma.StringFilter {
  return { contains: value, mode: 'insensitive' };
}

function identifierMatchClauses(
  normalized: string,
  fields: Array<'vatId' | 'taxId' | 'taxNumber'>,
): Prisma.OrganizationWhereInput[] {
  const clauses: Prisma.OrganizationWhereInput[] = [];
  if (!normalized) return clauses;
  const digitCore = normalized.replace(/\D/g, '');
  for (const field of fields) {
    if (normalized.length >= 4) {
      clauses.push({ [field]: insensitiveContains(normalized) });
    }
    if (digitCore.length >= 6 && digitCore !== normalized) {
      clauses.push({ [field]: insensitiveContains(digitCore) });
    }
  }
  return clauses;
}

function legalNameMatchClauses(
  legalNameNormalized: string,
): Prisma.OrganizationWhereInput[] {
  const tokens = legalNameNormalized
    .split(/\s+/)
    .filter((t) => t.length >= 3)
    .sort((a, b) => b.length - a.length)
    .slice(0, 3);
  const clauses: Prisma.OrganizationWhereInput[] = [];
  for (const token of tokens) {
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

function phoneMatchClauses(phoneE164Normalized: string): Prisma.OrganizationWhereInput[] {
  const digits = phoneE164Normalized.replace(/\D/g, '');
  const tail = digits.length >= 8 ? digits.slice(-10) : digits;
  if (tail.length < 6) return [];
  return [{ phone: insensitiveContains(tail) }];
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
  }
  return clauses;
}

/**
 * Build OR clauses that narrow candidates using incoming signal values (Phase A — no normalized columns).
 */
export function buildSignalScopedPrefetchOrClauses(
  incoming: OrganizationDuplicateCheckNormalizedSignals,
): Prisma.OrganizationWhereInput[] {
  const orClauses: Prisma.OrganizationWhereInput[] = [];

  if (incoming.vatIdNormalized) {
    orClauses.push(...identifierMatchClauses(incoming.vatIdNormalized, ['vatId']));
  }
  if (incoming.taxIdNormalized) {
    orClauses.push(...identifierMatchClauses(incoming.taxIdNormalized, ['taxId', 'taxNumber']));
  }
  if (incoming.domainNormalized) {
    orClauses.push(...domainMatchClauses(incoming.domainNormalized));
  }
  if (incoming.legalNameNormalized) {
    orClauses.push(...legalNameMatchClauses(incoming.legalNameNormalized));
  }
  if (incoming.phoneE164Normalized) {
    orClauses.push(...phoneMatchClauses(incoming.phoneE164Normalized));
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