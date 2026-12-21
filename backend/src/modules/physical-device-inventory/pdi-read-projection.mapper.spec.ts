import {
  buildPdiVehicleDisplayLabel,
  mapPdiOrganizationDisplayProjection,
  mapPdiVehicleDisplayProjection,
} from './pdi-read-projection.mapper';

describe('pdi-read-projection.mapper', () => {
  it('prefers vehicleName then make/model for display label', () => {
    expect(
      buildPdiVehicleDisplayLabel({
        id: 'v1',
        vehicleName: 'Fleet Van 12',
        make: 'VW',
        model: 'Caddy',
      }),
    ).toBe('Fleet Van 12');
    expect(
      buildPdiVehicleDisplayLabel({
        id: 'v2',
        vehicleName: null,
        make: 'BMW',
        model: '320d',
      }),
    ).toBe('BMW 320d');
  });

  it('maps organization and vehicle projections without plate fields', () => {
    const vehicle = mapPdiVehicleDisplayProjection({
      id: 'v1',
      vehicleName: null,
      make: 'Audi',
      model: 'A3',
    });
    expect(vehicle).toEqual({ vehicleId: 'v1', displayLabel: 'Audi A3' });
    expect(vehicle).not.toHaveProperty('licensePlate');

    const org = mapPdiOrganizationDisplayProjection({
      id: 'o1',
      companyName: 'Acme Rental GmbH',
    });
    expect(org).toEqual({ organizationId: 'o1', displayName: 'Acme Rental GmbH' });
  });
});