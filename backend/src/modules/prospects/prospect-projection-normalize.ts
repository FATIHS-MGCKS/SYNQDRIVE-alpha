/** Normalization for prospect contact/location projections (aligned with legacy backfill mapper). */

export function normalizeProspectEmail(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  return value.trim().toLowerCase();
}

export function normalizeProspectPhone(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeProspectCountryIso2(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const trimmed = value.trim();
  if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase();
  return null;
}