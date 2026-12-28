import { ProspectGeocodeCacheService } from './prospect-geocode-cache.service';

describe('ProspectGeocodeCacheService', () => {
  const sample = { latitude: 52.5, longitude: 13.4, relevance: 0.9 };

  const pipelineOn = {
    workerEnabled: true,
    storageCompatibleAuthorized: true,
    endpointStorageCompatible: true,
    pipelineEnabled: true,
    jobAttempts: 3,
  };

  function buildService(
    cacheEnabled: boolean,
    cacheTtlSeconds: number,
    pipelineEnabled = true,
  ) {
    const redis = {
      get: jest.fn(),
      setex: jest.fn().mockResolvedValue('OK'),
    };
    const service = new ProspectGeocodeCacheService(redis as never, {
      ...pipelineOn,
      pipelineEnabled,
      cacheEnabled,
      cacheTtlSeconds,
    });
    return { service, redis };
  }

  it('skips Redis when geocode pipeline disabled', async () => {
    const { service, redis } = buildService(true, 30 * 86_400, false);
    expect(service.isCacheEnabled()).toBe(false);
    await service.set('rev', sample);
    expect(redis.setex).not.toHaveBeenCalled();
  });

  it('skips Redis when cache disabled (always re-fetch path)', async () => {
    const { service, redis } = buildService(false, 0);
    expect(service.isCacheEnabled()).toBe(false);
    await expect(service.get('rev')).resolves.toBeNull();
    await service.set('rev', sample);
    expect(redis.get).not.toHaveBeenCalled();
    expect(redis.setex).not.toHaveBeenCalled();
  });

  it('uses configured TTL when cache enabled', async () => {
    const ttl = 30 * 86_400;
    const { service, redis } = buildService(true, ttl);
    redis.get.mockResolvedValue(JSON.stringify(sample));
    await expect(service.get('abc')).resolves.toEqual(sample);
    await service.set('abc', sample);
    expect(redis.setex).toHaveBeenCalledWith(
      expect.stringContaining('prs:geocode:v1:abc'),
      ttl,
      JSON.stringify(sample),
    );
  });
});