import { createHash } from 'node:crypto';

export type ProspectGeocodeAddressInput = {
  street: string | null | undefined;
  postalCode: string | null | undefined;
  city: string | null | undefined;
  stateRegion: string | null | undefined;
  country: string | null | undefined;
};

function norm(part: string | null | undefined): string {
  return (part ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Minimum address signal for Mapbox forward geocode (matches stations fail-closed rule). */
export function isProspectGeocodableAddress(input: ProspectGeocodeAddressInput): boolean {
  const street = (input.street ?? '').trim();
  const city = (input.city ?? '').trim();
  const postal = (input.postalCode ?? '').trim();
  return street.length > 0 && (city.length > 0 || postal.length > 0);
}

export function buildProspectGeocodeQuery(input: ProspectGeocodeAddressInput): string | null {
  if (!isProspectGeocodableAddress(input)) return null;
  const streetPart = (input.street ?? '').trim();
  const cityPart = (input.city ?? '').trim();
  const postalPart = (input.postalCode ?? '').trim();
  const countryPart = (input.country ?? '').trim();
  return [streetPart, postalPart, cityPart, countryPart].filter((s) => s.length > 0).join(', ');
}

/** Stable revision + Redis cache key material for a normalized address. */
export function prospectGeocodeAddressRevision(input: ProspectGeocodeAddressInput): string {
  const payload = [
    norm(input.street),
    norm(input.postalCode),
    norm(input.city),
    norm(input.stateRegion),
    norm(input.country),
  ].join('|');
  return createHash('sha256').update(payload).digest('hex');
}

export function prospectGeocodeCacheKeyForRevision(addressRevision: string): string {
  return addressRevision;
}