import { SetMetadata } from '@nestjs/common';
import type { MasterProspectsWiredPlatformKey } from '@modules/users/platform-permissions/master-prospects-platform-permission.catalog';

export const MASTER_PROSPECTS_PERMISSION_METADATA_KEY = 'masterProspectsPlatformPermission';

/** Requires `MASTER_ADMIN` or active DB grant + JWT claim for the given prospects platform permission. */
export const RequireMasterProspectsPermission = (permissionKey: MasterProspectsWiredPlatformKey) =>
  SetMetadata(MASTER_PROSPECTS_PERMISSION_METADATA_KEY, permissionKey);