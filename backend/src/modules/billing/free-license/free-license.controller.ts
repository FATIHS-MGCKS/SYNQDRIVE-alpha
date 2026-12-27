import {
  Body,
  Controller,
  ForbiddenException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '@shared/auth/roles.guard';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterBillingDelegateMfaGuard } from '@shared/auth/master-billing-delegate-mfa.guard';
import { RequireMasterBilling } from '@shared/decorators/require-master-billing.decorator';
import { RequireMasterAdminMfa } from '@shared/decorators/require-master-admin-mfa.decorator';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { RequireBillingFinancialPermission } from '../billing-permission.matrix';
import { BillingFinancialPermissionGuard } from '../billing-financial-permission.guard';
import { FreeLicenseGrantDto, FreeLicenseRevokeDto } from './free-license.dto';
import { FreeLicenseService } from './free-license.service';

type AuthenticatedRequest = {
  user?: { id?: string };
};

@Controller('admin/billing/organizations/:orgId/free-licenses')
@UseGuards(
  RolesGuard,
  PermissionsGuard,
  MasterBillingGuard,
  MasterAdminMfaGuard,
  MasterBillingDelegateMfaGuard,
  BillingFinancialPermissionGuard,
)
@RequireMasterBilling()
@RequireMasterAdminMfa(STEP_UP_ACTION.MASTER_BILLING)
export class FreeLicenseController {
  constructor(private readonly freeLicense: FreeLicenseService) {}

  @Post()
  @RequireBillingFinancialPermission('billing:free-license:write')
  async grant(
    @Param('orgId') orgId: string,
    @Body() body: FreeLicenseGrantDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const actorUserId = req.user?.id;
    if (!actorUserId) {
      throw new ForbiddenException('Authentication required');
    }

    const validTo =
      body.validTo === undefined
        ? null
        : body.validTo == null
          ? null
          : new Date(body.validTo);

    return this.freeLicense.grant({
      organizationId: orgId,
      targetOrganizationId: orgId,
      actorUserId,
      productKeys: body.productKeys,
      justification: body.justification,
      validFrom: body.validFrom ? new Date(body.validFrom) : undefined,
      validTo,
      ownerApprovalReference: body.ownerApprovalReference ?? null,
    });
  }

  @Post(':grantId/revoke')
  @RequireBillingFinancialPermission('billing:free-license:write')
  async revoke(
    @Param('orgId') orgId: string,
    @Param('grantId') grantId: string,
    @Body() body: FreeLicenseRevokeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const actorUserId = req.user?.id;
    if (!actorUserId) {
      throw new ForbiddenException('Authentication required');
    }

    return this.freeLicense.revoke({
      organizationId: orgId,
      grantId,
      actorUserId,
      reason: body.reason,
    });
  }
}