import {
  PROSPECT_FORWARD_GEOCODE_DATASET,
  isStorageCompatibleGeocodeEndpoint,
  prospectForwardGeocodeEndpointBase,
} from './prospect-forward-geocode.util';

describe('prospect forward geocode endpoint', () => {
  it('uses temporary mapbox.places as configured dataset', () => {
    expect(PROSPECT_FORWARD_GEOCODE_DATASET).toBe('mapbox.places');
    expect(prospectForwardGeocodeEndpointBase()).toContain('/mapbox.places/');
    expect(isStorageCompatibleGeocodeEndpoint(prospectForwardGeocodeEndpointBase())).toBe(false);
  });

  it('treats mapbox.places-permanent base as storage-compatible', () => {
    expect(
      isStorageCompatibleGeocodeEndpoint(
        'https://api.mapbox.com/geocoding/v5/mapbox.places-permanent/',
      ),
    ).toBe(true);
  });
});