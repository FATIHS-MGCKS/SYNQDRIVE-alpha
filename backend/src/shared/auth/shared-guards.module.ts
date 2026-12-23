import { Global, Module } from '@nestjs/common';
import { BillingEntitlementResolverModule } from '@modules/billing/billing-entitlement-resolver.module';
import { ProductLicenseGuard } from '@modules/products/product-license.guard';
import { PrismaModule } from '@shared/database/prisma.module';
import { OrgScopingGuard } from './org-scoping.guard';
import { VehicleOwnershipGuard } from './vehicle-ownership.guard';
import { EffectiveAccessLoaderService } from './effective-access-loader.service';
import { PermissionsGuard } from './permissions.guard';
import { MasterBillingGuard } from './master-billing.guard';
import { MasterProspectsPermissionGuard } from './master-prospects-permission.guard';
import { StationAccessService } from '@shared/stations/station-access.service';
import { StationScopeGuard } from '@shared/guards/station-scope.guard';
@Global()
@Module({
  imports: [PrismaModule, BillingEntitlementResolverModule],
  providers: [
    EffectiveAccessLoaderService,
    OrgScopingGuard,
    VehicleOwnershipGuard,
    PermissionsGuard,
    MasterBillingGuard,
    MasterProspectsPermissionGuard,
    StationAccessService,
    StationScopeGuard,
    ProductLicenseGuard,
  ],
  exports: [
    EffectiveAccessLoaderService,
    OrgScopingGuard,
    VehicleOwnershipGuard,
    PermissionsGuard,
    MasterBillingGuard,
    MasterProspectsPermissionGuard,
    StationAccessService,
    StationScopeGuard,
    ProductLicenseGuard,
    BillingEntitlementResolverModule,
  ],
})
export class SharedGuardsModule {}
