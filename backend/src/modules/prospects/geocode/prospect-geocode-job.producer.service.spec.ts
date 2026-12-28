import { ProspectGeocodeSource } from '@prisma/client';
import { ProspectGeocodeJobProducerService } from './prospect-geocode-job.producer.service';

describe('ProspectGeocodeJobProducerService', () => {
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
      { cacheEnabled: true, cacheTtlSeconds: 2_592_000, workerEnabled: true, jobAttempts: 3 },
    );
    await service.enqueueForLocation('p1', 'loc1');
    expect(queue.add).not.toHaveBeenCalled();
    expect(prisma.prospectLocation.update).not.toHaveBeenCalled();
  });
});