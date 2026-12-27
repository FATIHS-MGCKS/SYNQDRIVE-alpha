import {
  Controller,
  Get,
  Param,
  Post,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { BillingStripeMode } from '@prisma/client';
import { RolesGuard } from '@shared/auth/roles.guard';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { RequireMasterBilling } from '@shared/decorators/require-master-billing.decorator';
import { StripeCatalogMappingService } from './stripe-catalog-mapping.service';
import { ConnectStripeCatalogMappingDto } from './dto/stripe-catalog-mapping.dto';
import { StripeCatalogSyncService } from './stripe-catalog-sync.service';
import { SyncStripeCatalogDto } from './dto/stripe-catalog-sync.dto';
import { VerifyStripeCatalogAccountDto } from './dto/stripe-catalog-account-verify.dto';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterBillingDelegateMfaGuard } from '@shared/auth/master-billing-delegate-mfa.guard';
import { RequireMasterAdminMfa } from '@shared/decorators/require-master-admin-mfa.decorator';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { RequireBillingFinancialPermission } from './billing-permission.matrix';
import { BillingFinancialPermissionGuard } from './billing-financial-permission.guard';

@Controller('admin/billing')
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
export class StripeCatalogMappingController {
  constructor(
    private readonly catalogMappings: StripeCatalogMappingService,
    private readonly catalogSync: StripeCatalogSyncService,
  ) {}

  @Get('stripe-catalog-mappings')
  async listMappings(
    @Query('priceVersionId') priceVersionId?: string,
    @Query('priceBookId') priceBookId?: string,
    @Query('billingProductId') billingProductId?: string,
    @Query('stripeMode') stripeMode?: BillingStripeMode,
    @Query('includeDisabled') includeDisabled?: string,
  ) {
    return this.catalogMappings.listMappings({
      priceVersionId,
      priceBookId,
      billingProductId,
      stripeMode,
      includeDisabled: includeDisabled === 'true',
    });
  }

  @Get('stripe-catalog-mappings/:mappingId')
  async getMapping(@Param('mappingId') mappingId: string) {
    return this.catalogMappings.getMappingById(mappingId);
  }

  @Get('price-versions/:versionId/stripe-mappings')
  async listVersionMappings(@Param('versionId') versionId: string) {
    return this.catalogMappings.listMappings({ priceVersionId: versionId, includeDisabled: true });
  }

  @Get('price-versions/:versionId/stripe-mappings/:stripeMode/status')
  async getVersionMappingStatus(
    @Param('versionId') versionId: string,
    @Param('stripeMode') stripeMode: BillingStripeMode,
  ) {
    return this.catalogMappings.getMappingStatus(versionId, stripeMode);
  }

  @Post('price-versions/:versionId/stripe-mappings/connect')
  @RequireBillingFinancialPermission('billing:stripe_catalog:write')
  async connectMapping(
    @Param('versionId') versionId: string,
    @Body() body: ConnectStripeCatalogMappingDto,
  ) {
    return this.catalogMappings.connectMapping({
      priceVersionId: versionId,
      stripeMode: body.stripeMode,
      stripeProductId: body.stripeProductId,
      stripePriceId: body.stripePriceId,
      billingProductId: body.billingProductId,
      currency: body.currency,
      billingInterval: body.billingInterval,
    });
  }

  @Post('stripe-catalog-mappings/:mappingId/validate')
  @RequireBillingFinancialPermission('billing:stripe_catalog:write')
  async validateMapping(@Param('mappingId') mappingId: string) {
    return this.catalogMappings.validateMapping(mappingId);
  }

  @Post('stripe-catalog-mappings/:mappingId/deactivate')
  @RequireBillingFinancialPermission('billing:stripe_catalog:write')
  async deactivateMapping(@Param('mappingId') mappingId: string) {
    return this.catalogMappings.deactivateMapping(mappingId);
  }

  @Post('price-versions/:versionId/stripe-sync')
  @RequireBillingFinancialPermission('billing:stripe_catalog:write')
  async syncPriceVersion(
    @Param('versionId') versionId: string,
    @Body() body: SyncStripeCatalogDto,
  ) {
    return this.catalogSync.syncPriceVersion({
      priceVersionId: versionId,
      stripeMode: body.stripeMode,
    });
  }

  @Post('price-versions/:versionId/stripe-sync/dry-run')
  @RequireBillingFinancialPermission('billing:stripe_catalog:write')
  async dryRunSyncPriceVersion(
    @Param('versionId') versionId: string,
    @Body() body: SyncStripeCatalogDto,
  ) {
    return this.catalogSync.dryRunSyncPriceVersion({
      priceVersionId: versionId,
      stripeMode: body.stripeMode,
    });
  }

  @Post('stripe-catalog/account-verify')
  @RequireBillingFinancialPermission('billing:stripe_catalog:write')
  async verifyStripeCatalogAccount(@Body() body: VerifyStripeCatalogAccountDto) {
    return this.catalogMappings.verifyConfiguredStripeAccount({
      expectedAccountId: body.expectedAccountId,
    });
  }

  @Post('stripe-catalog-mappings/:mappingId/sync')
  @RequireBillingFinancialPermission('billing:stripe_catalog:write')
  async retrySyncMapping(@Param('mappingId') mappingId: string) {
    return this.catalogSync.retrySyncMapping(mappingId);
  }

  @Post('stripe-catalog-sync/scan-stale')
  @RequireBillingFinancialPermission('billing:stripe_catalog:write')
  async scanStaleMappings() {
    return this.catalogSync.scanStaleMappings();
  }
}
