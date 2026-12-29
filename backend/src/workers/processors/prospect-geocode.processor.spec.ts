import { Job } from 'bullmq';
import { ProspectGeocodeProcessor } from './prospect-geocode.processor';

describe('ProspectGeocodeProcessor', () => {
  it('short-circuits without calling geocode service when pipeline disabled', async () => {
    const geocode = { processJob: jest.fn() };
    const processor = new ProspectGeocodeProcessor(geocode as never, {
      pipelineEnabled: false,
      workerEnabled: false,
      storageCompatibleAuthorized: false,
      endpointStorageCompatible: false,
      cacheEnabled: false,
      cacheTtlSeconds: 0,
      jobAttempts: 3,
    });
    const job = { id: 'j1', data: { prospectId: 'p1', locationId: 'loc1', addressRevision: 'r' } } as Job;
    await processor.process(job);
    expect(geocode.processJob).not.toHaveBeenCalled();
  });

  it('delegates to geocode service when pipeline enabled', async () => {
    const geocode = { processJob: jest.fn().mockResolvedValue(undefined) };
    const data = { prospectId: 'p1', locationId: 'loc1', addressRevision: 'r' };
    const processor = new ProspectGeocodeProcessor(geocode as never, {
      pipelineEnabled: true,
      workerEnabled: true,
      storageCompatibleAuthorized: true,
      endpointStorageCompatible: true,
      cacheEnabled: true,
      cacheTtlSeconds: 86_400,
      jobAttempts: 3,
    });
    const job = { id: 'j1', data } as Job;
    await processor.process(job);
    expect(geocode.processJob).toHaveBeenCalledWith(data);
  });
});