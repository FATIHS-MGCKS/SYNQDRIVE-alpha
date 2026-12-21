import { Module } from '@nestjs/common';
import { ActivityLogModule } from '@modules/activity-log/activity-log.module';
import { IamMfaModule } from '@modules/iam-mfa/iam-mfa.module';
import { AuthApiModule } from '@modules/auth/auth.module';
import { VehiclesModule } from '@modules/vehicles/vehicles.module';
import { PhysicalDeviceInventoryController } from './physical-device-inventory.controller';
import { PdiVehicleInstallSearchService } from './pdi-vehicle-install-search.service';
import { PhysicalDeviceInventoryService } from './physical-device-inventory.service';
import {
  defaultPdiIdentityMonitoringClock,
  PDI_IDENTITY_MONITORING_CLOCK,
} from './pdi-identity-monitoring.clock';
import { PdiIdentityMonitoringService } from './pdi-identity-monitoring.service';
import { PdiMasterIntelligenceReadController } from './pdi-master-intelligence-read.controller';
import { PdiMasterIntelligenceReadService } from './pdi-master-intelligence-read.service';

@Module({
  imports: [ActivityLogModule, IamMfaModule, AuthApiModule, VehiclesModule],
  controllers: [PhysicalDeviceInventoryController, PdiMasterIntelligenceReadController],
  providers: [
    {
      provide: PDI_IDENTITY_MONITORING_CLOCK,
      useValue: defaultPdiIdentityMonitoringClock,
    },
    PhysicalDeviceInventoryService,
    PdiIdentityMonitoringService,
    PdiMasterIntelligenceReadService,
    PdiVehicleInstallSearchService,
  ],
  exports: [PhysicalDeviceInventoryService, PdiIdentityMonitoringService],
})
export class PhysicalDeviceInventoryModule {}
