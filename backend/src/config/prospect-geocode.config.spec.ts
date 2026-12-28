import { prospectForwardGeocodeEndpointBase } from '@modules/prospects/geocode/prospect-forward-geocode.util';
import { ProspectGeocodeService } from '@modules/prospects/geocode/prospect-geocode.service';

describe('prospectGeocode config', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    delete process.env.PRS_GEOCODE_WORKER_ENABLED;
    delete process.env.PRS_GEOCODE_STORAGE_COMPATIBLE_AUTHORIZED;
    delete process.env.PRS_GEOCODE_CACHE_ENABLED;
    delete process.env.PRS_GEOCODE_CACHE_TTL_DAYS;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  async function loadConfig() {
    const mod = await import('./prospect-geocode.config');
    return (mod.default as unknown as () => {
      workerEnabled: boolean;
      storageCompatibleAuthorized: boolean;
      endpointStorageCompatible: boolean;
      pipelineEnabled: boolean;
      cacheEnabled: boolean;
    })();
  }

  it('defaults worker, storage auth, pipeline and cache off when env unset', async () => {
    const cfg = await loadConfig();
    expect(cfg.workerEnabled).toBe(false);
    expect(cfg.storageCompatibleAuthorized).toBe(false);
    expect(cfg.pipelineEnabled).toBe(false);
    expect(cfg.cacheEnabled).toBe(false);
  });

  it('keeps pipeline off when only PRS_GEOCODE_WORKER_ENABLED=true', async () => {
    process.env.PRS_GEOCODE_WORKER_ENABLED = 'true';
    const cfg = await loadConfig();
    expect(cfg.workerEnabled).toBe(true);
    expect(cfg.storageCompatibleAuthorized).toBe(false);
    expect(cfg.pipelineEnabled).toBe(false);
    expect(cfg.cacheEnabled).toBe(false);
  });

  it('keeps pipeline and cache off when both env flags true but endpoint is temporary mapbox.places', async () => {
    expect(prospectForwardGeocodeEndpointBase()).toContain('mapbox.places');
    process.env.PRS_GEOCODE_WORKER_ENABLED = 'true';
    process.env.PRS_GEOCODE_STORAGE_COMPATIBLE_AUTHORIZED = 'true';
    const cfg = await loadConfig();
    expect(cfg.workerEnabled).toBe(true);
    expect(cfg.storageCompatibleAuthorized).toBe(true);
    expect(cfg.endpointStorageCompatible).toBe(false);
    expect(cfg.pipelineEnabled).toBe(false);
    expect(cfg.cacheEnabled).toBe(false);
  });
});

describe('prospectGeocode config regression — env flags true, temporary endpoint', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    process.env.PRS_GEOCODE_WORKER_ENABLED = 'true';
    process.env.PRS_GEOCODE_STORAGE_COMPATIBLE_AUTHORIZED = 'true';
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('processJob performs zero Prisma/cache I/O when pipeline disabled by endpoint gate', async () => {
    const mod = await import('./prospect-geocode.config');
    const cfg = mod.default as unknown as () => {
      workerEnabled: boolean;
      storageCompatibleAuthorized: boolean;
      endpointStorageCompatible: boolean;
      pipelineEnabled: boolean;
      cacheEnabled: boolean;
      cacheTtlSeconds: number;
      jobAttempts: number;
    };
    const loaded = cfg();
    expect(loaded.pipelineEnabled).toBe(false);
    expect(loaded.cacheEnabled).toBe(false);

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
    const service = new ProspectGeocodeService(prisma as never, cache as never, loaded);
    await service.processJob({
      prospectId: 'p1',
      locationId: 'loc1',
      addressRevision: 'rev',
    });
    expect(prisma.prospectLocation.findFirst).not.toHaveBeenCalled();
    expect(prisma.prospectLocation.update).not.toHaveBeenCalled();
    expect(cache.get).not.toHaveBeenCalled();
    expect(cache.set).not.toHaveBeenCalled();
  });
});