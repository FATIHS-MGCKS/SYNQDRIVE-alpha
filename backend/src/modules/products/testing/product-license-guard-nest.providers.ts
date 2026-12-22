import type { Provider } from '@nestjs/common';
import { BillingEntitlementResolver } from '@modules/billing/billing-entitlement-resolver.service';

/**
 * Nest test/provider stub for modules that register `ProductLicenseGuard` directly.
 * Legacy-path guard tests (default) do not call the bridge; strict-mode suites may
 * override `resolveBridgeEffectiveDecision` on the returned `useValue`.
 */
export function billingEntitlementResolverProductLicenseGuardStubProvider(): Provider {
  return {
    provide: BillingEntitlementResolver,
    useValue: {
      resolve: jest.fn(),
      resolveBridgeEffectiveDecision: jest.fn(),
      getEntitlementBridge: jest.fn(),
    },
  };
}