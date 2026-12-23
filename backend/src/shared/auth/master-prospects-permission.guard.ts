import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserPlatformRole } from '@prisma/client';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { PLATFORM_PERMISSION_KEY_TO_JWT } from '@modules/users/platform-permissions/platform-permission.constants';
import {
  MASTER_PROSPECTS_PERMISSION_METADATA_KEY,
} from '@shared/decorators/require-master-prospects-permission.decorator';
import type { MasterProspectsWiredPlatformKey } from '@modules/users/platform-permissions/master-prospects-platform-permission.catalog';

/**
 * Fine-grained Acquisition Center access for delegated platform operators.
 * `MASTER_ADMIN` bypasses; others need an active DB grant and matching JWT claim.
 */
@Injectable()
export class MasterProspectsPermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly platformPermissions: PlatformPermissionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permissionKey = this.reflector.getAllAndOverride<
      MasterProspectsWiredPlatformKey | undefined
    >(MASTER_PROSPECTS_PERMISSION_METADATA_KEY, [context.getHandler(), context.getClass()]);

    if (!permissionKey) {
      throw new ForbiddenException('Prospect permission not configured for route');
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as
      | {
          id?: string;
          platformRole?: string;
          platformPermissions?: string[];
        }
      | undefined;

    if (!user?.id) {
      throw new ForbiddenException('Authentication required');
    }

    if (user.platformRole === UserPlatformRole.MASTER_ADMIN) {
      return true;
    }

    const jwtValue = PLATFORM_PERMISSION_KEY_TO_JWT[permissionKey];
    const hasGrant = await this.platformPermissions.hasActiveGrant(user.id, permissionKey);
    if (!hasGrant) {
      throw new ForbiddenException('Master prospects permission required');
    }

    const claims = Array.isArray(user.platformPermissions) ? user.platformPermissions : [];
    if (!claims.includes(jwtValue)) {
      throw new ForbiddenException('Master prospects access requires a refreshed access token');
    }

    return true;
  }
}