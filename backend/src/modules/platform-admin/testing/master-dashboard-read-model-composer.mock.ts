import { MasterDashboardReadModelComposer } from '../master-dashboard-read-model/master-dashboard-read-model.composer';

export const masterDashboardReadModelComposerMockProvider = {
  provide: MasterDashboardReadModelComposer,
  useValue: {
    composeEnvelope: jest.fn(),
    composeScaffoldEnvelope: jest.fn(),
  },
};