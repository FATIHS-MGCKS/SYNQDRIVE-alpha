import { ProspectGeocodeSource } from '@prisma/client';
import { ProspectGeocodeJobProducerService } from './prospect-geocode-job.producer.service';

describe('ProspectGeocodeJobProducerService', () => {
  const enabledConfig = {
    cacheEnabled: true,
    cacheTtlSeconds: 2_592_000,
    workerEnabled: true,
    storageCompatibleAuthorized: true,
    endpointStorageCompatible: true,
    pipelineEnabled: true,
    jobAttempts: 3,
  };

  it('enqueueForLocation is a no-op when pipeline disabled', async () => {
    const prisma = {
      prospectLocation: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };
    const queue = { add: jest.fn(), getJob: jest.fn() };
    const service = new ProspectGeocodeJobProducerService(
      prisma as never,
      queue as never,
      { ...enabledConfig, pipelineEnabled: false },
    );
    await service.enqueueForLocation('p1', 'loc1');
    expect(prisma.prospectLocation.findFirst).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('enqueueForLocation is a no-op when worker enabled but storage authorization off', async () => {
    const prisma = {
      prospectLocation: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };
    const queue = { add: jest.fn(), getJob: jest.fn() };
    const service = new ProspectGeocodeJobProducerService(
      prisma as never,
      queue as never,
      { ...enabledConfig, workerEnabled: true, storageCompatibleAuthorized: false, pipelineEnabled: false },
    );
    await service.enqueueForLocation('p1', 'loc1');
    expect(prisma.prospectLocation.findFirst).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('enqueuePrimaryLocationForProspect is a no-op when pipeline disabled (no findFirst)', async () => {
    const prisma = {
      prospectLocation: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
    };
    const queue = { add: jest.fn(), getJob: jest.fn() };
    const service = new ProspectGeocodeJobProducerService(
      prisma as never,
      queue as never,
      { ...enabledConfig, pipelineEnabled: false },
    );
    await service.enqueuePrimaryLocationForProspect('p1');
    expect(prisma.prospectLocation.findFirst).not.toHaveBeenCalled();
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('buildJobId is colon-free for BullMQ', () => {
    const id = ProspectGeocodeJobProducerService.buildJobId(
      'p1',
      'loc1',
      'revaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    );
    expect(id).toMatch(/^prs-geocode-[a-f0-9]{40}$/);
    expect(id).not.toContain(':');
  });

  it('enqueueForLocation skips manual pin with coordinates', async () => {
    const prisma = {
      prospectLocation: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'loc1',
          prospectId: 'p1',
          geocodeSource: ProspectGeocodeSource.MANUAL_PIN,
          latitude: 50,
          longitude: 8,
          street: 'A',
          city: 'B',
          postalCode: null,
          stateRegion: null,
          country: 'de',
        }),
        update: jest.fn(),
      },
    };
    const queue = { add: jest.fn() };
    const service = new ProspectGeocodeJobProducerService(
      prisma as never,
      queue as never,
      enabledConfig,
    );
    await service.enqueueForLocation('p1', 'loc1');
    expect(queue.add).not.toHaveBeenCalled();
    expect(prisma.prospectLocation.update).not.toHaveBeenCalled();
  });

  it('enqueueForLocation skips coordinate clear when an in-flight job already exists', async () => {
    const prisma = {
      prospectLocation: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'loc1',
          prospectId: 'p1',
          geocodeSource: null,
          latitude: 52.1,
          longitude: 13.1,
          street: 'Street 1',
          city: 'Berlin',
          postalCode: '10115',
          stateRegion: null,
          country: 'de',
        }),
        update: jest.fn(),
      },
    };
    const queue = {
      add: jest.fn(),
      getJob: jest.fn().mockResolvedValue({
        getState: jest.fn().mockResolvedValue('waiting'),
      }),
    };
    const service = new ProspectGeocodeJobProducerService(
      prisma as never,
      queue as never,
      enabledConfig,
    );
    await service.enqueueForLocation('p1', 'loc1');
    expect(queue.add).not.toHaveBeenCalled();
    expect(prisma.prospectLocation.update).not.toHaveBeenCalled();
  });
});