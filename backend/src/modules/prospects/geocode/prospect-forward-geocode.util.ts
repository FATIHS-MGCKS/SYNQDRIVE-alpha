import { Logger } from '@nestjs/common';
import { mapboxAccessToken, resolveGeocodeCountryFilter } from '../../stations/station-geocode.util';
import type { ProspectGeocodeAddressInput } from './prospect-geocode-address.util';
import { buildProspectGeocodeQuery } from './prospect-geocode-address.util';

export type ProspectForwardGeocodeResult = {
  latitude: number;
  longitude: number;
  relevance: number | null;
};

/** Mapbox Geocoding API v5 origin — prospects forward geocode uses this base only. */
export const MAPBOX_GEOCODING_V5_API_ORIGIN = 'https://api.mapbox.com/geocoding/v5/';

/**
 * Configured dataset segment for prospect forward geocode (path after v5/).
 * Temporary `mapbox.places` is not storage-compatible — see `isStorageCompatibleGeocodeEndpoint`.
 */
export const PROSPECT_FORWARD_GEOCODE_DATASET = 'mapbox.places';

/** Base URL prefix used when building Mapbox forward-geocode requests (includes trailing slash). */
export function prospectForwardGeocodeEndpointBase(): string {
  return `${MAPBOX_GEOCODING_V5_API_ORIGIN}${PROSPECT_FORWARD_GEOCODE_DATASET}/`;
}

/**
 * Whether geocode results from the given endpoint base may be cached or persisted
 * under Mapbox storage-compatible licensing. Fail-closed: temporary `mapbox.places` → false.
 */
export function isStorageCompatibleGeocodeEndpoint(endpointBase: string): boolean {
  const normalized = endpointBase.trim().toLowerCase();
  return normalized.includes('/mapbox.places-permanent/');
}

const logger = new Logger('ProspectForwardGeocode');

/**
 * Mapbox forward geocode for prospect addresses — same relevance floor and
 * address sufficiency rules as `stations.service` geocode helper.
 */
export async function forwardGeocodeProspectAddress(
  input: ProspectGeocodeAddressInput,
): Promise<ProspectForwardGeocodeResult | null> {
  const token = mapboxAccessToken();
  if (!token) return null;

  const query = buildProspectGeocodeQuery(input);
  if (!query) return null;

  const countryFilter = resolveGeocodeCountryFilter(input.country);

  const url =
    `${prospectForwardGeocodeEndpointBase()}${encodeURIComponent(query)}.json` +
    `?${countryFilter ? `country=${countryFilter}&` : ''}` +
    `types=address,postcode,place` +
    `&limit=1` +
    `&language=de` +
    `&access_token=${token}`;

  try {
    const res = await fetch(url);
    if (!res.ok) {
      logger.warn(`Mapbox geocoding HTTP ${res.status} for "${query}"`);
      return null;
    }
    const json = (await res.json()) as {
      features?: Array<{ center?: [number, number]; relevance?: number }>;
    };
    const feature = json.features?.[0];
    if (!feature?.center || feature.center.length !== 2) {
      logger.warn(`Mapbox geocoding: no result for "${query}"`);
      return null;
    }
    if (typeof feature.relevance === 'number' && feature.relevance < 0.5) {
      logger.warn(
        `Mapbox geocoding: low-confidence result (${feature.relevance}) for "${query}"`,
      );
      return null;
    }
    const [lng, lat] = feature.center;
    if (
      typeof lat !== 'number' ||
      typeof lng !== 'number' ||
      !Number.isFinite(lat) ||
      !Number.isFinite(lng)
    ) {
      return null;
    }
    return {
      latitude: lat,
      longitude: lng,
      relevance: typeof feature.relevance === 'number' ? feature.relevance : null,
    };
  } catch (err) {
    logger.warn(`Mapbox geocoding failed for "${query}": ${(err as Error).message}`);
    return null;
  }
}