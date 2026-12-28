import { Logger } from '@nestjs/common';
import { mapboxAccessToken, resolveGeocodeCountryFilter } from '../../stations/station-geocode.util';
import type { ProspectGeocodeAddressInput } from './prospect-geocode-address.util';
import { buildProspectGeocodeQuery } from './prospect-geocode-address.util';

export type ProspectForwardGeocodeResult = {
  latitude: number;
  longitude: number;
  relevance: number | null;
};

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
    `https://api.mapbox.com/geocoding/v5/mapbox.places/` +
    `${encodeURIComponent(query)}.json` +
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