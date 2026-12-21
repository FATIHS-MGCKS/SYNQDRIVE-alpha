import { PdiIdentityMonitoringService } from './pdi-identity-monitoring.service';

/** Minimal stub for operator/CLI Nest test modules that construct PhysicalDeviceInventoryService. */
export function createPdiIdentityMonitoringServiceStub(): Pick<
  PdiIdentityMonitoringService,
  'getLiveSnapshot'
> {
  return {
    getLiveSnapshot: async () => ({
      evaluatedAt: new Date().toISOString(),
      evaluationScope: 'RUPTELA_R1_ACTIVE_INSTALL',
      lastSuccessfulDimoVehicleSyncAt: null,
      inventoryRegisteredCount: 0,
      inventoryInstalledCount: 0,
      summary: { matchCount: 0, driftCount: 0, unconfirmedCount: 0 },
      devices: [],
      note: 'stub',
    }),
  };
}

export const PDI_IDENTITY_MONITORING_STUB_PROVIDER = {
  provide: PdiIdentityMonitoringService,
  useValue: createPdiIdentityMonitoringServiceStub(),
};