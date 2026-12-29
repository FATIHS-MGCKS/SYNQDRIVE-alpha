import { ProspectGeocodeSource } from '@prisma/client';
import type { ProspectGeocodeAddressInput } from './prospect-geocode-address.util';
import { isProspectGeocodableAddress } from './prospect-geocode-address.util';

export type ProspectLocationGeocodeFields = ProspectGeocodeAddressInput & {
  geocodeSource: ProspectGeocodeSource | null;
  latitude: number | null;
  longitude: number | null;
};

function hasValidCoord(lat: number | null, lng: number | null): boolean {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  );
}

/** When false, do not enqueue or overwrite stored coordinates. */
export function shouldEnqueueProspectGeocode(location: ProspectLocationGeocodeFields): boolean {
  if (location.geocodeSource === ProspectGeocodeSource.MANUAL_PIN && hasValidCoord(location.latitude, location.longitude)) {
    return false;
  }
  return isProspectGeocodableAddress(location);
}