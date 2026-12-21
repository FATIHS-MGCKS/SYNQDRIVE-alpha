import type { PrismaService } from '@shared/database/prisma.service';
import { PhysicalDeviceInventoryService } from '../physical-device-inventory.service';
import type { PdiIdentityMonitoringService } from '../pdi-identity-monitoring.service';

export function createPhysicalDeviceInventoryServiceForTests(
  prisma: PrismaService,
  identityMonitoring?: Partial<PdiIdentityMonitoringService>,
): PhysicalDeviceInventoryService {
  const monitoring = {
    getLiveSnapshot: jest.fn().mockResolvedValue({
      evaluatedAt: new Date().toISOString(),
      summary: { matchCount: 0, driftCount: 0, unconfirmedCount: 0 },
    }),
    ...identityMonitoring,
  } as unknown as PdiIdentityMonitoringService;
  return new PhysicalDeviceInventoryService(prisma, monitoring);
}