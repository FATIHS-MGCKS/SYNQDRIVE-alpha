import {
  buildProspectGeocodeQuery,
  isProspectGeocodableAddress,
  prospectGeocodeAddressRevision,
} from './prospect-geocode-address.util';

describe('prospect-geocode-address.util', () => {
  it('requires street plus city or postal code', () => {
    expect(isProspectGeocodableAddress({ street: 'Hauptstr. 1', city: 'Berlin', postalCode: null, stateRegion: null, country: 'de' })).toBe(true);
    expect(isProspectGeocodableAddress({ street: 'Hauptstr. 1', city: null, postalCode: '10115', stateRegion: null, country: 'de' })).toBe(true);
    expect(isProspectGeocodableAddress({ street: 'Hauptstr. 1', city: null, postalCode: null, stateRegion: null, country: 'de' })).toBe(false);
    expect(isProspectGeocodableAddress({ street: null, city: 'Berlin', postalCode: '10115', stateRegion: null, country: 'de' })).toBe(false);
  });

  it('builds stable address revisions', () => {
    const a = prospectGeocodeAddressRevision({
      street: ' Main St ',
      postalCode: '12345',
      city: 'Town',
      stateRegion: null,
      country: 'DE',
    });
    const b = prospectGeocodeAddressRevision({
      street: 'main st',
      postalCode: '12345',
      city: 'town',
      stateRegion: '',
      country: 'de',
    });
    expect(a).toBe(b);
    expect(buildProspectGeocodeQuery({
      street: 'Main St',
      postalCode: '12345',
      city: 'Town',
      stateRegion: null,
      country: 'DE',
    })).toBe('Main St, 12345, Town, DE');
  });
});