import { Module } from '@nestjs/common';
import { PlatformPermissionsModule } from '@modules/users/platform-permissions/platform-permissions.module';
import { FreeLicenseController } from './free-license.controller';
import { FreeLicenseExpiryService } from './free-license-expiry.service';
import { FreeLicenseGrantMarkerService } from './free-license-grant-marker.service';
import { FreeLicensePersistenceService } from './free-license.persistence';
import { FreeLicenseService } from './free-license.service';

@Module({
  imports: [PlatformPermissionsModule],
  controllers: [FreeLicenseController],
  providers: [
    FreeLicenseService,
    FreeLicensePersistenceService,
    FreeLicenseExpiryService,
    FreeLicenseGrantMarkerService,
  ],
  exports: [FreeLicenseService, FreeLicenseExpiryService, FreeLicenseGrantMarkerService],
})
export class FreeLicenseModule {}