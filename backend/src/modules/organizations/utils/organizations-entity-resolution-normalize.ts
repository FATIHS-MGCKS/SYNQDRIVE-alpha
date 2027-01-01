/**
 * Organizations-local entity normalization (PRS-AF-004 Option A).
 * Parity with prospects-entity-resolution-normalize is enforced via golden-vector unit tests.
 */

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
  'co',
  'ltd',
  'inc',
  'llc',
  'sarl',
  'sa',
  'bv',
  'nv',
]);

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

export type OrganizationDuplicateCheckAddressInput = {
  street?: string | null;
  postalCode?: string | null;
  city?: string | null;
  country?: string | null;
};

export type OrganizationDuplicateCheckRawInput = {
  legalCompanyName?: string | null;
  companyName?: string | null;
  websiteUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  vatId?: string | null;
  taxId?: string | null;
  country?: string | null;
  address?: OrganizationDuplicateCheckAddressInput | null;
};

export type OrganizationDuplicateCheckNormalizedSignals = {
  legalNameNormalized: string | null;
  domainNormalized: string | null;
  phoneE164Normalized: string | null;
  /** Strong match signal — `vatId` field only (not taxId). */
  vatIdNormalized: string | null;
  /** Weak match signal — national tax identifiers (`taxId` / org `taxNumber` on candidates). */
  taxIdNormalized: string | null;
  addressNormalized: string | null;
};

function collapseWhitespace(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function stripDiacriticsForLegalName(value: string): string {
  return value.normalize('NFKD').replace(/\p{M}/gu, '');
}

export function normalizeOrganizationLegalName(value: string | null | undefined): string | null {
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

export function normalizeOrganizationRegistrableDomain(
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

function collapsePhoneWhitespace(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const collapsed = trimmed.replace(/\s+/g, '');
  if (collapsed.startsWith('+')) {
    return `+${collapsed.slice(1).replace(/\s+/g, '')}`;
  }
  return collapsed;
}

export function normalizeOrganizationPhoneE164(
  raw: string | null | undefined,
  defaultCountryIso2: string | null = 'DE',
): string | null {
  if (!raw?.trim()) return null;
  const compact = collapsePhoneWhitespace(raw).replace(/[^\d+]/g, '');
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

export function normalizeOrganizationVatId(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const alnum = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return alnum || null;
}

/** Same deterministic strip as VAT; used for weak tax-id matching only. */
export function normalizeOrganizationTaxId(value: string | null | undefined): string | null {
  return normalizeOrganizationVatId(value);
}

export function normalizeOrganizationAddressKey(
  address: OrganizationDuplicateCheckAddressInput | null | undefined,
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

function domainFromEmail(email: string | null | undefined): string | null {
  if (!email?.trim()) return null;
  const at = email.indexOf('@');
  if (at < 0) return null;
  return normalizeOrganizationRegistrableDomain(email.slice(at + 1));
}

export function normalizeOrganizationDuplicateCheckSignals(
  input: OrganizationDuplicateCheckRawInput,
): OrganizationDuplicateCheckNormalizedSignals {
  const legalSource = input.legalCompanyName?.trim()
    ? input.legalCompanyName
    : (input.companyName ?? null);
  const country = input.country ?? input.address?.country ?? null;
  const domainSource =
    input.websiteUrl?.trim() ? input.websiteUrl : domainFromEmail(input.email);
  return {
    legalNameNormalized: normalizeOrganizationLegalName(legalSource),
    domainNormalized: normalizeOrganizationRegistrableDomain(domainSource),
    phoneE164Normalized: normalizeOrganizationPhoneE164(input.phone, country),
    vatIdNormalized: normalizeOrganizationVatId(input.vatId),
    taxIdNormalized: normalizeOrganizationTaxId(input.taxId),
    addressNormalized: normalizeOrganizationAddressKey(input.address),
  };
}