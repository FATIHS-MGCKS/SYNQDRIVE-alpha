import { SetMetadata } from '@nestjs/common';
import type { PermissionLevel } from '@shared/decorators/require-permission.decorator';
import type { PermissionModuleKey } from '@shared/auth/permission.constants';
import {
  evaluateModulePermission,
  type MembershipPermissionsMap,
} from '@shared/auth/permission.util';

/**
 * Canonical billing financial IAM slugs (OD-CBE-P2-007 / SUB-P2-PR-015).
 * Enforcement reuses the existing membership `{ module, read|write|manage }` engine
 * and platform `master-billing` — no parallel permission store.
 */
export const BILLING_FINANCIAL_PERMISSION_KEY = 'billing_financial_permission';

export const BILLING_FINANCIAL_PERMISSION_SLUGS = [
  'billing:read',
  'billing:write',
  'billing:discount:write',
  'billing:contract:write',
  'billing:payment_method:admin',
  'billing:manual_payment:write',
  'billing:reconciliation:write',
  'billing:stripe_ops:write',
  'billing:pricing:write',
  'billing:stripe_catalog:write',
  'billing:lifecycle:write',
  'billing:outbox:replay',
  'billing:free-license:write',
] as const;

export type BillingFinancialPermissionSlug = (typeof BILLING_FINANCIAL_PERMISSION_SLUGS)[number];

export type BillingRouteAudience = 'tenant' | 'master';

export interface BillingTenantPermissionRequirement {
  readonly audience: 'tenant';
  readonly module: PermissionModuleKey;
  readonly level: PermissionLevel;
}

export interface BillingMasterPermissionRequirement {
  readonly audience: 'master';
  readonly roles: readonly ['MASTER_ADMIN'];
  readonly requireMasterBilling: boolean;
  /** When false, `master-billing` delegates must not invoke the route (pricebook policy). */
  readonly allowMasterBillingDelegate: boolean;
  readonly requiresMfaStepUp: boolean;
}

export type BillingFinancialPermissionRequirement =
  | BillingTenantPermissionRequirement
  | BillingMasterPermissionRequirement;

export const BILLING_FINANCIAL_PERMISSION_REQUIREMENTS: Readonly<
  Record<BillingFinancialPermissionSlug, BillingFinancialPermissionRequirement>
> = {
  'billing:read': { audience: 'tenant', module: 'billing', level: 'read' },
  'billing:write': { audience: 'tenant', module: 'billing', level: 'write' },
  'billing:discount:write': {
    audience: 'master',
    roles: ['MASTER_ADMIN'],
    requireMasterBilling: true,
    allowMasterBillingDelegate: true,
    requiresMfaStepUp: true,
  },
  'billing:contract:write': {
    audience: 'master',
    roles: ['MASTER_ADMIN'],
    requireMasterBilling: true,
    allowMasterBillingDelegate: true,
    requiresMfaStepUp: true,
  },
  'billing:payment_method:admin': {
    audience: 'master',
    roles: ['MASTER_ADMIN'],
    requireMasterBilling: true,
    allowMasterBillingDelegate: true,
    requiresMfaStepUp: true,
  },
  'billing:manual_payment:write': {
    audience: 'master',
    roles: ['MASTER_ADMIN'],
    requireMasterBilling: true,
    allowMasterBillingDelegate: true,
    requiresMfaStepUp: true,
  },
  'billing:reconciliation:write': {
    audience: 'master',
    roles: ['MASTER_ADMIN'],
    requireMasterBilling: true,
    allowMasterBillingDelegate: true,
    requiresMfaStepUp: true,
  },
  'billing:stripe_ops:write': {
    audience: 'master',
    roles: ['MASTER_ADMIN'],
    requireMasterBilling: true,
    allowMasterBillingDelegate: true,
    requiresMfaStepUp: true,
  },
  'billing:pricing:write': {
    audience: 'master',
    roles: ['MASTER_ADMIN'],
    requireMasterBilling: false,
    allowMasterBillingDelegate: false,
    requiresMfaStepUp: true,
  },
  'billing:stripe_catalog:write': {
    audience: 'master',
    roles: ['MASTER_ADMIN'],
    requireMasterBilling: true,
    allowMasterBillingDelegate: true,
    requiresMfaStepUp: true,
  },
  'billing:lifecycle:write': {
    audience: 'master',
    roles: ['MASTER_ADMIN'],
    requireMasterBilling: false,
    allowMasterBillingDelegate: false,
    requiresMfaStepUp: true,
  },
  'billing:outbox:replay': {
    audience: 'master',
    roles: ['MASTER_ADMIN'],
    requireMasterBilling: true,
    allowMasterBillingDelegate: true,
    requiresMfaStepUp: true,
  },
  'billing:free-license:write': {
    audience: 'master',
    roles: ['MASTER_ADMIN'],
    requireMasterBilling: true,
    allowMasterBillingDelegate: true,
    requiresMfaStepUp: true,
  },
};

/** Declares the billing IAM slug enforced by `BillingFinancialPermissionGuard`. */
export const RequireBillingFinancialPermission = (slug: BillingFinancialPermissionSlug) =>
  SetMetadata(BILLING_FINANCIAL_PERMISSION_KEY, slug);

export interface BillingFinancialRouteBinding {
  readonly controller:
    | 'BillingController'
    | 'MasterSubscriptionController'
    | 'StripeCatalogMappingController'
    | 'FreeLicenseController';
  readonly handler: string;
  readonly slug: BillingFinancialPermissionSlug;
  /** When true, route must appear in financial-mutation permission tests. */
  readonly mutatesFinancialState: boolean;
  /**
   * Master subscription routes inherit `@RequireMasterBilling()` at class level.
   * Stripe catalog routes inherit class-level master billing as well.
   */
  readonly masterBillingMetadataScope?: 'class' | 'handler';
}

export const BILLING_FINANCIAL_ROUTE_BINDINGS: readonly BillingFinancialRouteBinding[] = [
  // —— Tenant SaaS billing ——
  {
    controller: 'BillingController',
    handler: 'createCustomerPortal',
    slug: 'billing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'createSetupIntent',
    slug: 'billing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'syncPaymentMethods',
    slug: 'billing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'setDefaultPaymentMethod',
    slug: 'billing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'detachPaymentMethod',
    slug: 'billing:write',
    mutatesFinancialState: true,
  },
  // —— Master platform billing (BillingController) ——
  {
    controller: 'BillingController',
    handler: 'createSubscription',
    slug: 'billing:lifecycle:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'ingestLifecycleCommand',
    slug: 'billing:lifecycle:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'syncOrganizationStripe',
    slug: 'billing:stripe_ops:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'pushOrganizationStripe',
    slug: 'billing:stripe_ops:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'replayBillingOutboxDelivery',
    slug: 'billing:outbox:replay',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'syncOrganizationPaymentMethods',
    slug: 'billing:payment_method:admin',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'adminSetDefaultPaymentMethod',
    slug: 'billing:payment_method:admin',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'adminDetachPaymentMethod',
    slug: 'billing:payment_method:admin',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'recordManualPayment',
    slug: 'billing:manual_payment:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'runBillingReconciliation',
    slug: 'billing:reconciliation:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'resolveBillingReconciliationDrift',
    slug: 'billing:reconciliation:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'autoFixBillingReconciliationDrift',
    slug: 'billing:reconciliation:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'createPriceBook',
    slug: 'billing:pricing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'createDraftVersion',
    slug: 'billing:pricing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'saveDraftPriceVersion',
    slug: 'billing:pricing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'publishPriceVersion',
    slug: 'billing:pricing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'duplicatePriceVersion',
    slug: 'billing:pricing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'archivePriceVersion',
    slug: 'billing:pricing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'cancelScheduledPriceVersion',
    slug: 'billing:pricing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'deleteDraftPriceVersion',
    slug: 'billing:pricing:write',
    mutatesFinancialState: true,
  },
  {
    controller: 'BillingController',
    handler: 'simulatePriceVersion',
    slug: 'billing:pricing:write',
    mutatesFinancialState: false,
  },
  // —— Master subscription contract surface ——
  {
    controller: 'MasterSubscriptionController',
    handler: 'createDraft',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'assignRental',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'assignFleet',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'selectPriceVersion',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'configureTrial',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'configureBillingAnchor',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'activate',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'pause',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'reactivate',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'scheduleCancel',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'revokeCancel',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'scheduleTariffChange',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'schedulePriceVersionChange',
    slug: 'billing:contract:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'addDiscount',
    slug: 'billing:discount:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'updateDiscount',
    slug: 'billing:discount:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'MasterSubscriptionController',
    handler: 'endDiscount',
    slug: 'billing:discount:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  // —— Stripe catalog mapping (master) ——
  {
    controller: 'StripeCatalogMappingController',
    handler: 'connectMapping',
    slug: 'billing:stripe_catalog:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'StripeCatalogMappingController',
    handler: 'deactivateMapping',
    slug: 'billing:stripe_catalog:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'StripeCatalogMappingController',
    handler: 'syncPriceVersion',
    slug: 'billing:stripe_catalog:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'StripeCatalogMappingController',
    handler: 'retrySyncMapping',
    slug: 'billing:stripe_catalog:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'StripeCatalogMappingController',
    handler: 'scanStaleMappings',
    slug: 'billing:stripe_catalog:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'StripeCatalogMappingController',
    handler: 'validateMapping',
    slug: 'billing:stripe_catalog:write',
    mutatesFinancialState: false,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'StripeCatalogMappingController',
    handler: 'dryRunSyncPriceVersion',
    slug: 'billing:stripe_catalog:write',
    mutatesFinancialState: false,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'StripeCatalogMappingController',
    handler: 'verifyStripeCatalogAccount',
    slug: 'billing:stripe_catalog:write',
    mutatesFinancialState: false,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'FreeLicenseController',
    handler: 'grant',
    slug: 'billing:free-license:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
  {
    controller: 'FreeLicenseController',
    handler: 'revoke',
    slug: 'billing:free-license:write',
    mutatesFinancialState: true,
    masterBillingMetadataScope: 'class',
  },
];

export const BILLING_FINANCIAL_MUTATION_ROUTE_BINDINGS = BILLING_FINANCIAL_ROUTE_BINDINGS.filter(
  (binding) => binding.mutatesFinancialState,
);

export function isBillingFinancialPermissionSlug(
  value: string,
): value is BillingFinancialPermissionSlug {
  return (BILLING_FINANCIAL_PERMISSION_SLUGS as readonly string[]).includes(value);
}

/** Fail-closed slug resolution — unknown slugs throw (no silent allow). */
export function resolveBillingFinancialPermissionRequirement(
  slug: string,
): BillingFinancialPermissionRequirement {
  if (!isBillingFinancialPermissionSlug(slug)) {
    throw new Error(`Unknown billing financial permission slug: ${slug}`);
  }
  return BILLING_FINANCIAL_PERMISSION_REQUIREMENTS[slug];
}

export function evaluateBillingFinancialTenantPermission(
  permissions: MembershipPermissionsMap | null,
  slug: BillingFinancialPermissionSlug,
): boolean {
  const requirement = resolveBillingFinancialPermissionRequirement(slug);
  if (requirement.audience !== 'tenant') {
    return false;
  }
  return evaluateModulePermission(permissions, requirement.module, requirement.level);
}

/** Legacy tenant capability keys used in billing.permissions.matrix.spec.ts */
export type BillingTenantCapability =
  | 'saas_subscription_read'
  | 'saas_invoices_read'
  | 'payment_method_read'
  | 'payment_method_manage'
  | 'customer_portal'
  | 'customer_invoices_read'
  | 'customer_invoices_write'
  | 'customer_payments_manage'
  | 'stripe_connect_manage';

const TENANT_CAPABILITY_SLUG: Record<
  Exclude<BillingTenantCapability, 'customer_invoices_read' | 'customer_invoices_write' | 'customer_payments_manage' | 'stripe_connect_manage'>,
  BillingFinancialPermissionSlug
> = {
  saas_subscription_read: 'billing:read',
  saas_invoices_read: 'billing:read',
  payment_method_read: 'billing:read',
  payment_method_manage: 'billing:write',
  customer_portal: 'billing:write',
};

export function evaluateBillingTenantCapability(
  permissions: MembershipPermissionsMap | null,
  capability: BillingTenantCapability,
): boolean {
  if (capability in TENANT_CAPABILITY_SLUG) {
    return evaluateBillingFinancialTenantPermission(
      permissions,
      TENANT_CAPABILITY_SLUG[capability as keyof typeof TENANT_CAPABILITY_SLUG],
    );
  }
  switch (capability) {
    case 'customer_invoices_read':
      return evaluateModulePermission(permissions, 'invoices', 'read');
    case 'customer_invoices_write':
      return evaluateModulePermission(permissions, 'invoices', 'write');
    case 'customer_payments_manage':
      return evaluateModulePermission(permissions, 'payments', 'write');
    case 'stripe_connect_manage':
      return evaluateModulePermission(permissions, 'payments-connect', 'manage');
    default:
      return false;
  }
}