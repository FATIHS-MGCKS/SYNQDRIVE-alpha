import { normalizeResearchPhone } from './prospects-research-csv-normalize';
import type {
  ProspectEntityResolutionAddressInput,
  ProspectEntityResolutionRawInput,
  ProspectEntityResolutionNormalizedSignals,
} from './prospects-entity-resolution.types';

const LEGAL_SUFFIX_TOKENS = new Set([
  'gmbh',
  'g.m.b.h',
  'mbh',
  'ag',
  'kg',
  'ohg',
  'eg',
  'e.u',
  'eu',
  'gbr',
  'ug',
  'haftungsbeschränkt',
  'haftungsbeschraenkt',
  'gesmbh',
  'gesellschaft',
  'mbh',
  'co',
  'kg',
  'ltd',
  'inc',
  'llc',
  'sarl',
  'sa',
  'bv',
  'nv',
]);

/** Multi-label public suffixes used for registrable-domain extraction (subset; no npm PSL). */
const MULTI_PART_PUBLIC_SUFFIXES = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'com.au',
  'net.au',
  'co.nz',
  'com.br',
  'co.jp',
  'com.tr',
]);

function collapseWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function stripDiacriticsForLegalName(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '');
}

/**
 * Legal name: lowercase, strip DACH/common legal suffix tokens, collapse whitespace.
 */
export function normalizeProspectLegalName(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  let working = collapseWhitespace(stripDiacriticsForLegalName(value)).toLowerCase();
  working = working.replace(/[.,]/g, ' ');
  const tokens = working.split(/\s+/).filter(Boolean);
  while (tokens.length > 0) {
    const joined = tokens.join(' ');
    const tailTwo = tokens.slice(-2).join(' ');
    const tailOne = tokens[tokens.length - 1] ?? '';
    if (LEGAL_SUFFIX_TOKENS.has(tailTwo.replace(/\./g, ''))) {
      tokens.splice(-2, 2);
      continue;
    }
    if (LEGAL_SUFFIX_TOKENS.has(tailOne.replace(/\./g, ''))) {
      tokens.pop();
      continue;
    }
    if (joined !== working) {
      working = tokens.join(' ');
      continue;
    }
    break;
  }
  const normalized = tokens.join(' ').trim();
  return normalized || null;
}

function hostnameFromUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    return new URL(withScheme).hostname.toLowerCase();
  } catch {
    const withoutPath = trimmed.split('/')[0]?.toLowerCase() ?? '';
    return withoutPath.replace(/^www\./, '') || null;
  }
}

/**
 * Registrable domain: strip www, apply a small public-suffix list (not sole merge key downstream).
 */
export function normalizeProspectRegistrableDomain(
  websiteOrHost: string | null | undefined,
): string | null {
  if (!websiteOrHost?.trim()) return null;
  let host = hostnameFromUrl(websiteOrHost);
  if (!host) return null;
  host = host.replace(/^www\./, '');
  const parts = host.split('.').filter(Boolean);
  if (parts.length < 2) return host;
  const lastTwo = parts.slice(-2).join('.');
  const lastThree = parts.slice(-3).join('.');
  if (parts.length >= 3 && MULTI_PART_PUBLIC_SUFFIXES.has(lastTwo)) {
    return lastThree;
  }
  return lastTwo;
}

/**
 * E.164-oriented normalization (DE default for leading 0); lightweight — not libphonenumber.
 */
export function normalizeProspectPhoneE164(
  raw: string | null | undefined,
  defaultCountryIso2: string | null = 'DE',
): string | null {
  if (!raw?.trim()) return null;
  const compact = normalizeResearchPhone(raw).replace(/[^\d+]/g, '');
  if (!compact) return null;
  if (compact.startsWith('+')) {
    const digits = compact.slice(1).replace(/\D/g, '');
    return digits ? `+${digits}` : null;
  }
  const digitsOnly = compact.replace(/\D/g, '');
  if (!digitsOnly) return null;
  if (digitsOnly.startsWith('00')) {
    return `+${digitsOnly.slice(2)}`;
  }
  const country = defaultCountryIso2?.toUpperCase() ?? 'DE';
  if (digitsOnly.startsWith('0') && country === 'DE') {
    return `+49${digitsOnly.slice(1)}`;
  }
  if (digitsOnly.startsWith('0') && country === 'AT') {
    return `+43${digitsOnly.slice(1)}`;
  }
  if (digitsOnly.startsWith('0') && country === 'CH') {
    return `+41${digitsOnly.slice(1)}`;
  }
  if (digitsOnly.length >= 10) {
    return `+${digitsOnly}`;
  }
  return `+${digitsOnly}`;
}

export function normalizeProspectVatId(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const alnum = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return alnum || null;
}

export function normalizeProspectAddressKey(
  address: ProspectEntityResolutionAddressInput | null | undefined,
): string | null {
  if (!address) return null;
  const parts = [
    address.street,
    address.postalCode,
    address.city,
    address.country?.trim().toUpperCase(),
  ]
    .map((p) => (p?.trim() ? collapseWhitespace(p).toLowerCase() : ''))
    .filter(Boolean);
  return parts.length > 0 ? parts.join('|') : null;
}

export function normalizeProspectEntitySignals(
  input: ProspectEntityResolutionRawInput,
): ProspectEntityResolutionNormalizedSignals {
  const legalSource = input.companyName ?? input.brandName ?? null;
  const country = input.address?.country ?? null;
  return {
    legalNameNormalized: normalizeProspectLegalName(legalSource),
    domainNormalized: normalizeProspectRegistrableDomain(input.websiteUrl),
    phoneE164Normalized: normalizeProspectPhoneE164(input.phone, country),
    vatIdNormalized: normalizeProspectVatId(input.vatId),
    addressNormalized: normalizeProspectAddressKey(input.address),
  };
}

/** Map a validated research CSV row object to resolution raw input (ignores external_research_id for identity). */
export function prospectEntityResolutionRawFromResearchRow(
  row: Record<string, unknown>,
): ProspectEntityResolutionRawInput {
  const str = (key: string): string | null => {
    const v = row[key];
    return typeof v === 'string' && v.trim() ? v : null;
  };
  return {
    companyName: str('company_name'),
    brandName: str('brand_name'),
    websiteUrl: str('website_url'),
    phone: str('phone'),
    email: str('email'),
    vatId: str('vat_id') ?? str('tax_id'),
    address: {
      street: str('street'),
      postalCode: str('postal_code'),
      city: str('city'),
      country: str('country'),
    },
    externalResearchId: str('external_research_id'),
    externalResearchNamespace: str('external_research_namespace'),
  };
}