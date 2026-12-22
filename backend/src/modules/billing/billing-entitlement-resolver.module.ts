import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '@shared/database/prisma.module';
import { BillingEntitlementResolver } from './billing-entitlement-resolver.service';

/**
 * Minimal billing read surface for {@link ProductLicenseGuard} and billing consumers (SUB-P2-PR-012).
 * Keeps {@link SharedGuardsModule} free of full {@link BillingModule} (email/doc/task graph).
 */
@Global()
@Module({
  imports: [PrismaModule],
  providers: [BillingEntitlementResolver],
  exports: [BillingEntitlementResolver],
})
export class BillingEntitlementResolverModule {}