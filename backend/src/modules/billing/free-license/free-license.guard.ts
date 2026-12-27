import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { UserPlatformRole } from '@prisma/client';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { FREE_LICENSE_FINANCIAL_PERMISSION_SLUG } from './opd02-free-license.registry';

export type FreeLicenseRequestUser = {
  id?: string;
  platformRole?: string;
  platformPermissions?: string[];
};

/**
 * Request-path guard for OPD-02 mutations until `billing:free-license:write` is registered
 * on the central billing financial matrix (SUB-P2-PR-015 extension / Users authority).
 */
@Injectable()
export class FreeLicenseMutationGuard implements CanActivate {
  constructor(private readonly platformPermissions: PlatformPermissionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user as FreeLicenseRequestUser | undefined;
    if (!user?.id) {
      throw new ForbiddenException('Authentication required');
    }

    const isMasterAdmin = user.platformRole === UserPlatformRole.MASTER_ADMIN;
    const jwtMasterBilling =
      Array.isArray(user.platformPermissions) &&
      user.platformPermissions.includes('master-billing');
    const hasMasterBilling =
      jwtMasterBilling || (await this.platformPermissions.hasActiveMasterBillingGrant(user.id));

    if (!isMasterAdmin && !hasMasterBilling) {
      throw new ForbiddenException(
        `Missing platform authorization for ${FREE_LICENSE_FINANCIAL_PERMISSION_SLUG}`,
      );
    }

    if (isMasterAdmin) {
      return true;
    }

    if (!hasMasterBilling) {
      throw new ForbiddenException(
        `Master billing delegation required for ${FREE_LICENSE_FINANCIAL_PERMISSION_SLUG}`,
      );
    }

    return true;
  }
}