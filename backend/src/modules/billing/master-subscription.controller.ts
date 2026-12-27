import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '@shared/database/prisma.service';
import {
  isCpaAssignPathUnifiedEnabled,
  ProductsService,
} from '@modules/products/products.service';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { RolesGuard } from '@shared/auth/roles.guard';
import { RequireMasterBilling } from '@shared/decorators/require-master-billing.decorator';
import { BillingSubscriptionAdminService } from './billing-subscription-admin.service';
import { BillingService } from './billing.service';
import { TenantSubscriptionOverviewService } from './tenant-subscription-overview.service';
import {
  MasterSubscriptionActivateDto,
  MasterSubscriptionAddDiscountDto,
  MasterSubscriptionAssignPlanDto,
  MasterSubscriptionBillingAnchorDto,
  MasterSubscriptionCancelDto,
  MasterSubscriptionDraftDto,
  MasterSubscriptionEffectiveAtDto,
  MasterSubscriptionEndDiscountDto,
  MasterSubscriptionLockVersionDto,
  MasterSubscriptionPreviewDto,
  MasterSubscriptionPriceVersionDto,
  MasterSubscriptionTrialDto,
  MasterSubscriptionUpdateDiscountDto,
} from './dto/master-subscription.dto';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterBillingDelegateMfaGuard } from '@shared/auth/master-billing-delegate-mfa.guard';
import { RequireMasterAdminMfa } from '@shared/decorators/require-master-admin-mfa.decorator';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { RequireBillingFinancialPermission } from './billing-permission.matrix';
import { BillingFinancialPermissionGuard } from './billing-financial-permission.guard';

@Controller('admin/billing/organizations/:orgId/subscription')
@UseGuards(
  RolesGuard,
  PermissionsGuard,
  MasterBillingGuard,
  MasterAdminMfaGuard,
  MasterBillingDelegateMfaGuard,
  BillingFinancialPermissionGuard,
)
@RequireMasterBilling()
@RequireMasterAdminMfa(STEP_UP_ACTION.MASTER_SUBSCRIPTION)
export class MasterSubscriptionController {
  constructor(
    private readonly subscriptionAdmin: BillingSubscriptionAdminService,
    private readonly subscriptionOverview: TenantSubscriptionOverviewService,
    private readonly billingService: BillingService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  async getContract(@Param('orgId') orgId: string) {
    return this.subscriptionAdmin.getContract(orgId);
  }

  @Get('overview')
  async getSubscriptionOverview(@Param('orgId') orgId: string) {
    return this.subscriptionOverview.getOverview(orgId);
  }

  @Get('commercial-read-state')
  async getCommercialReadState(@Param('orgId') orgId: string) {
    return this.billingService.getCommercialReadState(orgId);
  }

  @Get('history')
  async getHistory(@Param('orgId') orgId: string) {
    return this.subscriptionAdmin.getChangeHistory(orgId);
  }

  @Post('preview')
  async preview(@Param('orgId') orgId: string, @Body() body: MasterSubscriptionPreviewDto) {
    return this.subscriptionAdmin.previewChanges(orgId, {
      productKey: body.productKey,
      priceVersionId: body.priceVersionId,
      effectiveAt: body.effectiveAt ? new Date(body.effectiveAt) : undefined,
      anchorDay: body.anchorDay,
      proposedDiscount: body.proposedDiscount,
    });
  }

  @Post('draft')
  @RequireBillingFinancialPermission('billing:contract:write')
  async createDraft(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionDraftDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.createDraft(orgId, this.actor(req, idempotencyKey, body.lockVersion), body.currency);
  }

  @Post('assign-rental')
  @RequireBillingFinancialPermission('billing:contract:write')
  async assignRental(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionAssignPlanDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string }; ip?: string; route?: { path?: string }; headers?: Record<string, string | string[] | undefined> },
  ) {
    const result = await this.subscriptionAdmin.assignRental(
      orgId,
      this.actor(req, idempotencyKey, body.lockVersion),
      body.priceBookId,
    );
    await this.convergeCatalogAssignFromBillingPlan(orgId, 'RENTAL', req);
    return result;
  }

  @Post('assign-fleet')
  @RequireBillingFinancialPermission('billing:contract:write')
  async assignFleet(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionAssignPlanDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string }; ip?: string; route?: { path?: string }; headers?: Record<string, string | string[] | undefined> },
  ) {
    const result = await this.subscriptionAdmin.assignFleet(
      orgId,
      this.actor(req, idempotencyKey, body.lockVersion),
      body.priceBookId,
    );
    await this.convergeCatalogAssignFromBillingPlan(orgId, 'FLEET', req);
    return result;
  }

  @Patch('price-version')
  @RequireBillingFinancialPermission('billing:contract:write')
  async selectPriceVersion(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionPriceVersionDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.selectPriceVersion(
      orgId,
      this.actor(req, idempotencyKey, body.lockVersion),
      body.priceVersionId,
      body.priceBookId,
    );
  }

  @Post('trial')
  @RequireBillingFinancialPermission('billing:contract:write')
  async configureTrial(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionTrialDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.configureTrial(orgId, this.actor(req, idempotencyKey, body.lockVersion), {
      priceVersionId: body.priceVersionId,
      trialEndAt: new Date(body.trialEndAt),
      priceBookId: body.priceBookId,
    });
  }

  @Patch('billing-anchor')
  @RequireBillingFinancialPermission('billing:contract:write')
  async configureBillingAnchor(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionBillingAnchorDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.configureBillingAnchor(
      orgId,
      this.actor(req, idempotencyKey, body.lockVersion),
      body.anchorDay,
    );
  }

  @Post('activate')
  @RequireBillingFinancialPermission('billing:contract:write')
  async activate(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionActivateDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.activate(orgId, this.actor(req, idempotencyKey, body.lockVersion), {
      priceVersionId: body.priceVersionId,
      priceBookId: body.priceBookId,
    });
  }

  @Post('pause')
  @RequireBillingFinancialPermission('billing:contract:write')
  async pause(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionLockVersionDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.pause(orgId, this.actor(req, idempotencyKey, body.lockVersion));
  }

  @Post('reactivate')
  @RequireBillingFinancialPermission('billing:contract:write')
  async reactivate(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionLockVersionDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.reactivate(orgId, this.actor(req, idempotencyKey, body.lockVersion));
  }

  @Post('schedule-cancel')
  @RequireBillingFinancialPermission('billing:contract:write')
  async scheduleCancel(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionCancelDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.scheduleCancel(
      orgId,
      this.actor(req, idempotencyKey, body.lockVersion),
      body.cancelAt ? new Date(body.cancelAt) : undefined,
    );
  }

  @Post('revoke-cancel')
  @RequireBillingFinancialPermission('billing:contract:write')
  async revokeCancel(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionLockVersionDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.revokeCancel(orgId, this.actor(req, idempotencyKey, body.lockVersion));
  }

  @Post('schedule-tariff-change')
  @RequireBillingFinancialPermission('billing:contract:write')
  async scheduleTariffChange(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionEffectiveAtDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.scheduleTariffChange(
      orgId,
      this.actor(req, idempotencyKey, body.lockVersion),
      {
        productKey: body.productKey!,
        effectiveAt: new Date(body.effectiveAt),
      },
    );
  }

  @Post('schedule-price-version-change')
  @RequireBillingFinancialPermission('billing:contract:write')
  async schedulePriceVersionChange(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionEffectiveAtDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.schedulePriceVersionChange(
      orgId,
      this.actor(req, idempotencyKey, body.lockVersion),
      {
        priceVersionId: body.priceVersionId!,
        effectiveAt: new Date(body.effectiveAt),
      },
    );
  }

  @Post('discounts')
  @RequireBillingFinancialPermission('billing:discount:write')
  async addDiscount(
    @Param('orgId') orgId: string,
    @Body() body: MasterSubscriptionAddDiscountDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.addDiscount(orgId, this.actor(req, idempotencyKey, body.lockVersion), {
      discountType: body.discountType,
      percentBps: body.percentBps,
      fixedAmountCents: body.fixedAmountCents,
      currency: body.currency,
      validFrom: new Date(body.validFrom),
      validTo: body.validTo ? new Date(body.validTo) : undefined,
      reason: body.reason,
      subscriptionItemId: body.subscriptionItemId,
      replacesDiscountId: body.replacesDiscountId,
    });
  }

  @Patch('discounts/:discountId')
  @RequireBillingFinancialPermission('billing:discount:write')
  async updateDiscount(
    @Param('orgId') orgId: string,
    @Param('discountId') discountId: string,
    @Body() body: MasterSubscriptionUpdateDiscountDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.updateDiscount(
      orgId,
      discountId,
      this.actor(req, idempotencyKey, body.lockVersion),
      {
        percentBps: body.percentBps,
        fixedAmountCents: body.fixedAmountCents,
        validTo: body.validTo ? new Date(body.validTo) : undefined,
        reason: body.reason,
      },
    );
  }

  @Post('discounts/:discountId/end')
  @RequireBillingFinancialPermission('billing:discount:write')
  async endDiscount(
    @Param('orgId') orgId: string,
    @Param('discountId') discountId: string,
    @Body() body: MasterSubscriptionEndDiscountDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Req() req: { user?: { id?: string } },
  ) {
    return this.subscriptionAdmin.endDiscount(
      orgId,
      discountId,
      this.actor(req, idempotencyKey, body.lockVersion),
      {
        validTo: body.validTo ? new Date(body.validTo) : undefined,
        reason: body.reason,
      },
    );
  }

  private async convergeCatalogAssignFromBillingPlan(
    orgId: string,
    billingProductKey: 'RENTAL' | 'FLEET',
    req: {
      user?: { id?: string };
      ip?: string;
      route?: { path?: string };
      headers?: Record<string, string | string[] | undefined>;
    },
  ): Promise<void> {
    if (!isCpaAssignPathUnifiedEnabled()) {
      return;
    }
    const actorUserId = req.user?.id;
    if (!actorUserId) {
      return;
    }
    const userAgent = req.headers?.['user-agent'];
    await ProductsService.createForMasterAssignConvergence(this.prisma).synchronizeOrganizationProductFromMasterBillingPlan(
      {
        orgId,
        billingProductKey,
        actorUserId,
        audit: {
          correlationId: randomUUID(),
          route: req.route?.path,
          ipAddress: req.ip,
          userAgent: typeof userAgent === 'string' ? userAgent : undefined,
        },
      },
    );
  }

  private actor(
    req: { user?: { id?: string }; requestId?: string },
    idempotencyKey?: string,
    lockVersion?: number,
    reason?: string,
  ) {
    return {
      actorUserId: req.user?.id ?? null,
      idempotencyKey,
      lockVersion,
      requestId: req.requestId ?? null,
      reason: reason ?? null,
    };
  }
}
