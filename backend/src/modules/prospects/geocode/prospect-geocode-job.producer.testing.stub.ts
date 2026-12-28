import type { ProspectGeocodeJobProducerService } from './prospect-geocode-job.producer.service';

/** No-op geocode producer for unit/integration tests that construct ProspectsService directly. */
export const prospectGeocodeJobProducerTestingStub: Pick<
  ProspectGeocodeJobProducerService,
  'enqueueForLocation' | 'enqueuePrimaryLocationForProspect' | 'addressRevisionFrom'
> = {
  enqueueForLocation: async () => {},
  enqueuePrimaryLocationForProspect: async () => {},
  addressRevisionFrom: () => '',
};