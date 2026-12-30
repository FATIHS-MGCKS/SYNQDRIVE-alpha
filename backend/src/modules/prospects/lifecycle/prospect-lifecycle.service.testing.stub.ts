import { ProspectLifecycleService } from './prospect-lifecycle.service';

export function prospectLifecycleServiceTestingStub(): Pick<
  ProspectLifecycleService,
  'transitionAdmin' | 'listTransitionsAdmin'
> {
  return {
    transitionAdmin: async () => {
      throw new Error('prospectLifecycleServiceTestingStub.transitionAdmin');
    },
    listTransitionsAdmin: async () => ({ items: [], nextCursor: null }),
  };
}

export const prospectsLifecycleServiceProvider = {
  provide: ProspectLifecycleService,
  useValue: prospectLifecycleServiceTestingStub(),
};