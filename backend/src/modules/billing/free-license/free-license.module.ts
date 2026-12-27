import { Module } from '@nestjs/common';
import { PlatformPermissionsModule } from '@modules/users/platform-permissions/platform-permissions.module';
import { FreeLicenseController } from './free-license.controller';
import { FreeLicenseMutationGuard } from './free-license.guard';
import { FreeLicensePersistenceService } from './free-license.persistence';
import { FreeLicenseService } from './free-license.service';

/**
 * OPD-02 free-license governance slice. Import from `BillingModule` to expose HTTP routes.
 */
@Module({
  imports: [PlatformPermissionsModule],
  controllers: [FreeLicenseController],
  providers: [FreeLicenseService, FreeLicensePersistenceService, FreeLicenseMutationGuard],
  exports: [FreeLicenseService],
})
export class FreeLicenseModule {}