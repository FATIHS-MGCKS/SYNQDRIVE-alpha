import { ProspectGeocodeService } from './prospect-geocode.service';

describe('ProspectGeocodeService', () => {
  it('processJob does not touch Prisma/cache/Mapbox when worker pipeline disabled', async () => {
    const prisma = {
      prospectLocation: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };
    const cache = {
      get: jest.fn(),
      set: jest.fn(),
    };
    const service = new ProspectGeocodeService(
      prisma as never,
      cache as never,
      {
        workerEnabled: false,
        storageCompatibleAuthorized: false,
        endpointStorageCompatible: false,
        pipelineEnabled: false,
        cacheEnabled: false,
        cacheTtlSeconds: 0,
        jobAttempts: 3,
      },
    );
    await service.processJob({
      prospectId: 'p1',
      locationId: 'loc1',
      addressRevision: 'rev',
    });
    expect(prisma.prospectLocation.findFirst).not.toHaveBeenCalled();
    expect(cache.get).not.toHaveBeenCalled();
  });
});