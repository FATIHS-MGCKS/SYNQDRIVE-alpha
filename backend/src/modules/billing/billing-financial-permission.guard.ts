import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserPlatformRole } from '@prisma/client';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { PrismaService } from '@shared/database/prisma.service';
import {
  MASTER_BILLING_PLATFORM_PERMISSION,
} from '@shared/decorators/require-master-billing.decorator';
import {
  normalizeMembershipPermissions,
  resolvePermissionOrgId,
} from '@shared/auth/permission.util';
import {
  BILLING_FINANCIAL_PERMISSION_KEY,
  type BillingFinancialPermissionSlug,
  type BillingFinancialRouteBinding,
  type BillingMasterPermissionRequirement,
  BILLING_FINANCIAL_MUTATION_ROUTE_BINDINGS,
  evaluateBillingFinancialTenantPermission,
  isBillingFinancialPermissionSlug,
  resolveBillingFinancialPermissionRequirement,
} from './billing-permission.matrix';

export type BillingFinancialRequestUser = {
  id?: string;
  platformRole?: string;
  membershipRole?: string;
  organizationId?: string;
  platformPermissions?: string[];
};

const CONTROLLER_CLASS_NAMES: Record<BillingFinancialRouteBinding['controller'], string> = {
  BillingController: 'BillingController',
  MasterSubscriptionController: 'MasterSubscriptionController',
  StripeCatalogMappingController: 'StripeCatalogMappingController',
  FreeLicenseController: 'FreeLicenseController',
};

function resolveBoundControllerName(className: string): BillingFinancialRouteBinding['controller'] | null {
  const entries = Object.entries(CONTROLLER_CLASS_NAMES) as Array<
    [BillingFinancialRouteBinding['controller'], string]
  >;
  for (const [key, value] of entries) {
    if (value === className) return key;
  }
  return null;
}

export function isBillingFinancialMutationRoute(
  controllerName: string,
  handlerName: string,
): boolean {
  const boundController = resolveBoundControllerName(controllerName);
  if (!boundController) return false;
  return BILLING_FINANCIAL_MUTATION_ROUTE_BINDINGS.some(
    (binding) => binding.controller === boundController && binding.handler === handlerName,
  );
}

/**
 * Request-path enforcement for `@RequireBillingFinancialPermission` slugs.
 * Uses existing membership JSON + platform `master-billing` grants — no parallel engine.
 */
@Injectable()
export class BillingFinancialPermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly platformPermissions: PlatformPermissionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handler = context.getHandler();
    const controllerClass = context.getClass();
    const handlerName = handler.name;
    const controllerName = controllerClass.name;

    const rawSlug = this.reflector.getAllAndOverride<string | undefined>(
      BILLING_FINANCIAL_PERMISSION_KEY,
      [handler, controllerClass],
    );

    if (!rawSlug) {
      if (isBillingFinancialMutationRoute(controllerName, handlerName)) {
        throw new ForbiddenException('Billing financial permission not configured for route');
      }
      return true;
    }

    if (!isBillingFinancialPermissionSlug(rawSlug)) {
      throw new ForbiddenException(`Unknown billing financial permission: ${rawSlug}`);
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as BillingFinancialRequestUser | undefined;

    await assertBillingFinancialPermissionSlug(
      rawSlug,
      user,
      request,
      this.prisma,
      this.platformPermissions,
    );
    return true;
  }
}

export async function assertBillingFinancialPermissionSlug(
  slug: BillingFinancialPermissionSlug,
  user: BillingFinancialRequestUser | undefined,
  request: { params?: Record<string, string>; query?: Record<string, string> },
  prisma: Pick<PrismaService, 'organizationMembership'>,
  platformPermissions: Pick<PlatformPermissionService, 'hasActiveMasterBillingGrant'>,
): Promise<void> {
  if (!user?.id) {
    throw new ForbiddenException('Authentication required');
  }

  const requirement = resolveBillingFinancialPermissionRequirement(slug);

  if (requirement.audience === 'tenant') {
    if (user.platformRole === UserPlatformRole.MASTER_ADMIN) {
      return;
    }

    const orgId = resolvePermissionOrgId(request, user);
    if (!orgId) {
      throw new ForbiddenException('Organization context required');
    }

    const membership = await prisma.organizationMembership.findFirst({
      where: { userId: user.id, organizationId: orgId, status: 'ACTIVE' },
      select: { role: true, permissions: true },
    });

    if (!membership) {
      throw new ForbiddenException('You do not have access to this organization');
    }

    if (membership.role === 'ORG_ADMIN') {
      return;
    }

    const permissions = normalizeMembershipPermissions(membership.permissions);
    if (!evaluateBillingFinancialTenantPermission(permissions, slug)) {
      throw new ForbiddenException(`Missing billing financial permission: ${slug}`);
    }
    return;
  }

  await assertMasterBillingFinancialSlug(
    requirement,
    slug,
    user,
    platformPermissions,
  );
}

async function assertMasterBillingFinancialSlug(
  requirement: BillingMasterPermissionRequirement,
  slug: BillingFinancialPermissionSlug,
  user: BillingFinancialRequestUser,
  platformPermissions: Pick<PlatformPermissionService, 'hasActiveMasterBillingGrant'>,
): Promise<void> {
  const isMasterAdmin = user.platformRole === UserPlatformRole.MASTER_ADMIN;

  if (isMasterAdmin) {
    return;
  }

  if (!requirement.allowMasterBillingDelegate) {
    throw new ForbiddenException(`Master administrator required for ${slug}`);
  }

  if (requirement.requireMasterBilling) {
    const hasGrant = await platformPermissions.hasActiveMasterBillingGrant(user.id!);
    if (!hasGrant) {
      throw new ForbiddenException('Master billing access required');
    }

    const claims = Array.isArray(user.platformPermissions) ? user.platformPermissions : [];
    if (!claims.includes(MASTER_BILLING_PLATFORM_PERMISSION)) {
      throw new ForbiddenException('Master billing access requires a refreshed access token');
    }
    return;
  }

  throw new ForbiddenException(`Insufficient platform role for ${slug}`);
}