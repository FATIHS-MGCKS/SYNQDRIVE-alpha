import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DEFAULT_ORGANIZATION_ROLE_TEMPLATES } from '@modules/users/defaults/organization-role.defaults';
import { PermissionsGuard } from '@shared/auth/permissions.guard';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import {
  evaluateModulePermission,
  normalizeMembershipPermissions,
  resolvePermissionOrgId,
  type MembershipPermissionsMap,
} from '@shared/auth/permission.util';
import { PAYMENT_PERMISSION_REQUIREMENTS } from '@modules/payments/payment-permission.constants';
import { PERMISSION_KEY } from '@shared/decorators/require-permission.decorator';
import { ROLES_KEY } from '@shared/decorators/roles.decorator';
import {
  MASTER_BILLING_KEY,
} from '@shared/decorators/require-master-billing.decorator';
import { resolveOrgScope } from './billing-scope.util';
import { BillingController } from './billing.controller';
import { MasterSubscriptionController } from './master-subscription.controller';
import { StripeCatalogMappingController } from './stripe-catalog-mapping.controller';
import { FreeLicenseController } from './free-license/free-license.controller';
import {
  BILLING_FINANCIAL_MUTATION_ROUTE_BINDINGS,
  BILLING_FINANCIAL_PERMISSION_KEY,
  BILLING_FINANCIAL_PERMISSION_REQUIREMENTS,
  BILLING_FINANCIAL_PERMISSION_SLUGS,
  evaluateBillingTenantCapability,
  resolveBillingFinancialPermissionRequirement,
  type BillingTenantCapability,
} from './billing-permission.matrix';
import {
  assertBillingFinancialPermissionSlug,
  BillingFinancialPermissionGuard,
} from './billing-financial-permission.guard';
import { MASTER_BILLING_PLATFORM_PERMISSION } from '@shared/decorators/require-master-billing.decorator';

const CONTROLLER_PROTOTYPES = {
  BillingController: BillingController.prototype,
  MasterSubscriptionController: MasterSubscriptionController.prototype,
  StripeCatalogMappingController: StripeCatalogMappingController.prototype,
  FreeLicenseController: FreeLicenseController.prototype,
} as const;

const templateByKey = (systemKey: string) =>
  DEFAULT_ORGANIZATION_ROLE_TEMPLATES.find((template) => template.systemKey === systemKey)!;

describe('Billing permissions matrix — tenant role templates', () => {
  const cases: Array<{
    label: string;
    systemKey: string;
    expected: Record<BillingTenantCapability, boolean>;
  }> = [
    {
      label: 'Org Admin',
      systemKey: 'org_admin',
      expected: {
        saas_subscription_read: true,
        saas_invoices_read: true,
        payment_method_read: true,
        payment_method_manage: true,
        customer_portal: true,
        customer_invoices_read: true,
        customer_invoices_write: true,
        customer_payments_manage: true,
        stripe_connect_manage: true,
      },
    },
    {
      label: 'Sub Admin (default template)',
      systemKey: 'sub_admin',
      expected: {
        saas_subscription_read: true,
        saas_invoices_read: true,
        payment_method_read: true,
        payment_method_manage: false,
        customer_portal: false,
        customer_invoices_read: true,
        customer_invoices_write: true,
        customer_payments_manage: false,
        stripe_connect_manage: false,
      },
    },
    {
      label: 'Accounting',
      systemKey: 'accounting',
      expected: {
        saas_subscription_read: false,
        saas_invoices_read: false,
        payment_method_read: false,
        payment_method_manage: false,
        customer_portal: false,
        customer_invoices_read: true,
        customer_invoices_write: true,
        customer_payments_manage: true,
        stripe_connect_manage: false,
      },
    },
    {
      label: 'Worker / Employee',
      systemKey: 'employee',
      expected: {
        saas_subscription_read: false,
        saas_invoices_read: false,
        payment_method_read: false,
        payment_method_manage: false,
        customer_portal: false,
        customer_invoices_read: false,
        customer_invoices_write: false,
        customer_payments_manage: false,
        stripe_connect_manage: false,
      },
    },
    {
      label: 'Driver',
      systemKey: 'driver',
      expected: {
        saas_subscription_read: false,
        saas_invoices_read: false,
        payment_method_read: false,
        payment_method_manage: false,
        customer_portal: false,
        customer_invoices_read: false,
        customer_invoices_write: false,
        customer_payments_manage: false,
        stripe_connect_manage: false,
      },
    },
  ];

  it.each(cases)('$label capability matrix matches template defaults', ({ systemKey, expected }) => {
    const permissions = normalizeMembershipPermissions(templateByKey(systemKey).permissions);
    for (const [capability, allowed] of Object.entries(expected) as Array<
      [BillingTenantCapability, boolean]
    >) {
      expect(evaluateBillingTenantCapability(permissions, capability)).toBe(allowed);
    }
  });

  it('Sub Admin with explicit billing.write override can manage payment methods and portal', () => {
    const base = normalizeMembershipPermissions(templateByKey('sub_admin').permissions)!;
    const overridden: MembershipPermissionsMap = {
      ...base,
      billing: { read: true, write: true, manage: false },
    };

    expect(evaluateBillingTenantCapability(overridden, 'payment_method_manage')).toBe(true);
    expect(evaluateBillingTenantCapability(overridden, 'customer_portal')).toBe(true);
    expect(evaluateBillingTenantCapability(overridden, 'stripe_connect_manage')).toBe(false);
  });

  it('Sub Admin without billing.write cannot open customer portal even if UI were tampered', () => {
    const permissions = normalizeMembershipPermissions(templateByKey('sub_admin').permissions);
    expect(evaluateBillingTenantCapability(permissions, 'customer_portal')).toBe(false);
  });
});

describe('Billing permissions matrix — direct API enforcement (hidden UI bypass)', () => {
  const reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
  const prisma = { organizationMembership: { findFirst: jest.fn() } };
  let guard: PermissionsGuard;

  const buildCtx = (
    user: Record<string, unknown>,
    orgId = 'org-a',
    required: { module: string; level: 'read' | 'write' | 'manage' } = {
      module: 'billing',
      level: 'write',
    },
  ) => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(required);
    return {
      switchToHttp: () => ({
        getRequest: () => ({
          user,
          params: { orgId },
          query: {},
        }),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    };
  };

  beforeEach(() => {
    guard = new PermissionsGuard(reflector, prisma as never);
    jest.clearAllMocks();
  });

  it('denies worker direct POST to billing.write routes without permission', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({
      role: 'WORKER',
      permissions: normalizeMembershipPermissions(templateByKey('employee').permissions),
    });

    await expect(
      guard.canActivate(
        buildCtx(
          { id: 'worker-1', organizationId: 'org-a' },
          'org-a',
          { module: 'billing', level: 'write' },
        ) as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies worker direct GET to customer invoices without invoices.read', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({
      role: 'WORKER',
      permissions: normalizeMembershipPermissions(templateByKey('employee').permissions),
    });

    await expect(
      guard.canActivate(
        buildCtx(
          { id: 'worker-1', organizationId: 'org-a' },
          'org-a',
          { module: 'invoices', level: 'read' },
        ) as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies driver direct GET to billing.read routes', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({
      role: 'DRIVER',
      permissions: normalizeMembershipPermissions(templateByKey('driver').permissions),
    });

    await expect(
      guard.canActivate(
        buildCtx(
          { id: 'driver-1', organizationId: 'org-a' },
          'org-a',
          { module: 'billing', level: 'read' },
        ) as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies worker direct customer invoice write without invoices.write', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({
      role: 'WORKER',
      permissions: normalizeMembershipPermissions(templateByKey('employee').permissions),
    });

    await expect(
      guard.canActivate(
        buildCtx(
          { id: 'worker-1', organizationId: 'org-a' },
          'org-a',
          { module: 'invoices', level: 'write' },
        ) as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows accounting sub-admin customer invoice write without SaaS billing', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue({
      role: 'SUB_ADMIN',
      permissions: normalizeMembershipPermissions(templateByKey('accounting').permissions),
    });

    await expect(
      guard.canActivate(
        buildCtx(
          { id: 'acct-1', organizationId: 'org-a' },
          'org-a',
          { module: 'invoices', level: 'write' },
        ) as never,
      ),
    ).resolves.toBe(true);

    await expect(
      guard.canActivate(
        buildCtx(
          { id: 'acct-1', organizationId: 'org-a' },
          'org-a',
          { module: 'billing', level: 'read' },
        ) as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies unauthenticated customer-style access', async () => {
    await expect(
      guard.canActivate(
        buildCtx(undefined as never, 'org-a', { module: 'billing', level: 'read' }) as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('denies tenant user without active membership (customer never receives org membership)', async () => {
    prisma.organizationMembership.findFirst.mockResolvedValue(null);

    await expect(
      guard.canActivate(
        buildCtx({ id: 'external-1', organizationId: 'org-a' }, 'org-a', {
          module: 'invoices',
          level: 'read',
        }) as never,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('Billing permissions matrix — organization boundary hardening', () => {
  it('rejects tenant spoofing orgId in billing scope resolver', () => {
    expect(() =>
      resolveOrgScope({ platformRole: 'USER', organizationId: 'org-a' }, 'org-b'),
    ).toThrow(ForbiddenException);
  });

  it('rejects tenant spoofing orgId in permission org resolver', () => {
    expect(() =>
      resolvePermissionOrgId(
        { params: { orgId: 'org-b' }, query: {} },
        { platformRole: 'USER', organizationId: 'org-a' },
      ),
    ).toThrow(ForbiddenException);
  });

  it('allows master admin cross-org lookup with explicit orgId', () => {
    expect(
      resolveOrgScope({ platformRole: 'MASTER_ADMIN' }, 'org-b'),
    ).toBe('org-b');
    expect(
      resolvePermissionOrgId(
        { params: { orgId: 'org-b' }, query: {} },
        { platformRole: 'MASTER_ADMIN' },
      ),
    ).toBe('org-b');
  });

  it('scopes tenant billing to JWT org when orgId omitted', () => {
    expect(
      resolveOrgScope({ platformRole: 'USER', organizationId: 'org-a' }, undefined),
    ).toBe('org-a');
  });
});

describe('Billing permissions matrix — master platform operators', () => {
  const reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
  const platformPermissions = {
    hasActiveMasterBillingGrant: jest.fn(),
  };
  let guard: MasterBillingGuard;

  const ctx = (user?: Record<string, unknown>) => ({
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  });

  beforeEach(() => {
    guard = new MasterBillingGuard(reflector, platformPermissions as never);
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(true);
    (platformPermissions.hasActiveMasterBillingGrant as jest.Mock).mockResolvedValue(false);
  });

  const masterCapabilities = [
    'contracts_read_write',
    'pricing_manage',
    'discounts_manage',
    'invoices_read',
    'manual_payment',
    'system_status',
    'webhook_retry',
    'email_retry',
    'reconciliation',
  ] as const;

  it.each(masterCapabilities)(
    'MASTER_ADMIN may access master billing mutations (%s)',
    async () => {
      await expect(
        guard.canActivate(ctx({ id: 'ma', platformRole: 'MASTER_ADMIN' }) as never),
      ).resolves.toBe(true);
    },
  );

  it('delegated master-billing operator may access mutations without MASTER_ADMIN role', async () => {
    (platformPermissions.hasActiveMasterBillingGrant as jest.Mock).mockResolvedValue(true);
    await expect(
      guard.canActivate(
        ctx({
          id: 'delegate',
          platformRole: 'USER',
          platformPermissions: ['master-billing'],
        }) as never,
      ),
    ).resolves.toBe(true);
  });

  it('tenant ORG_ADMIN cannot access master billing mutations', async () => {
    await expect(
      guard.canActivate(
        ctx({
          id: 'oa',
          platformRole: 'USER',
          membershipRole: 'ORG_ADMIN',
          organizationId: 'org-a',
        }) as never,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('tenant worker cannot access master billing mutations', async () => {
    await expect(
      guard.canActivate(ctx({ id: 'w', platformRole: 'USER', organizationId: 'org-a' }) as never),
    ).rejects.toThrow(ForbiddenException);
  });
});

describe('Billing permissions matrix — canonical slug registry (SUB-P2-PR-015)', () => {
  it('covers every slug with a requirement (fail-closed on unknown)', () => {
    for (const slug of BILLING_FINANCIAL_PERMISSION_SLUGS) {
      expect(resolveBillingFinancialPermissionRequirement(slug).audience).toBeDefined();
    }
    expect(() => resolveBillingFinancialPermissionRequirement('billing:unknown:slug')).toThrow(
      /Unknown billing financial permission slug/,
    );
  });

  it.each(BILLING_FINANCIAL_MUTATION_ROUTE_BINDINGS)(
    '$controller.$handler declares slug $slug and matching guards',
    (binding) => {
      const prototype = CONTROLLER_PROTOTYPES[binding.controller];
      const handler = (prototype as unknown as Record<string, unknown>)[binding.handler];
      expect(handler).toBeDefined();

      expect(Reflect.getMetadata(BILLING_FINANCIAL_PERMISSION_KEY, handler as object)).toBe(
        binding.slug,
      );

      const requirement = BILLING_FINANCIAL_PERMISSION_REQUIREMENTS[binding.slug];
      if (requirement.audience === 'tenant') {
        expect(Reflect.getMetadata(PERMISSION_KEY, handler as object)).toEqual({
          module: requirement.module,
          level: requirement.level,
        });
        return;
      }

      if (requirement.requireMasterBilling) {
        const masterBilling =
          Reflect.getMetadata(MASTER_BILLING_KEY, handler as object) ??
          Reflect.getMetadata(MASTER_BILLING_KEY, prototype.constructor);
        expect(masterBilling).toBe(true);
      }

      const roles =
        Reflect.getMetadata(ROLES_KEY, handler as object) ??
        Reflect.getMetadata(ROLES_KEY, prototype.constructor);
      if (roles) {
        expect(roles).toEqual(requirement.roles);
      }
    },
  );
});

describe('BillingFinancialPermissionGuard — request-path enforcement (IR-015-B1/B2)', () => {
  const reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
  const prisma = { organizationMembership: { findFirst: jest.fn() } };
  const platformPermissions = { hasActiveMasterBillingGrant: jest.fn() };
  let guard: BillingFinancialPermissionGuard;

  const buildCtx = (
    handler: (...args: unknown[]) => unknown,
    controllerClass: new (...args: unknown[]) => unknown,
    user?: Record<string, unknown>,
    orgId = 'org-a',
  ) => ({
    getHandler: () => handler,
    getClass: () => controllerClass,
    switchToHttp: () => ({
      getRequest: () => ({
        user,
        params: { orgId },
        query: {},
      }),
    }),
  });

  beforeEach(() => {
    guard = new BillingFinancialPermissionGuard(
      reflector,
      prisma as never,
      platformPermissions as never,
    );
    jest.clearAllMocks();
  });

  it('denies unknown financial permission slug on the request path', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue('billing:not-a-real-slug');
    await expect(
      guard.canActivate(
        buildCtx(
          BillingController.prototype.createCustomerPortal,
          BillingController,
          { id: 'u1', platformRole: 'USER', organizationId: 'org-a' },
        ) as never,
      ),
    ).rejects.toThrow(/Unknown billing financial permission/);
  });

  it('denies registered financial mutation when slug metadata is missing', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);
    await expect(
      guard.canActivate(
        buildCtx(
          BillingController.prototype.createCustomerPortal,
          BillingController,
          { id: 'u1', platformRole: 'USER', organizationId: 'org-a' },
        ) as never,
      ),
    ).rejects.toThrow(/not configured for route/);
  });

  it('passes through non-mutation routes without slug metadata', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);
    await expect(
      guard.canActivate(
        buildCtx(
          BillingController.prototype.getBillingSummary,
          BillingController,
          { id: 'u1', platformRole: 'USER', organizationId: 'org-a' },
        ) as never,
      ),
    ).resolves.toBe(true);
  });

  it('denies tenant worker for billing:write slug via guard', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue('billing:write');
    prisma.organizationMembership.findFirst.mockResolvedValue({
      role: 'WORKER',
      permissions: normalizeMembershipPermissions(templateByKey('employee').permissions),
    });

    await expect(
      guard.canActivate(
        buildCtx(
          BillingController.prototype.createCustomerPortal,
          BillingController,
          { id: 'worker-1', platformRole: 'USER', organizationId: 'org-a' },
        ) as never,
      ),
    ).rejects.toThrow(/Missing billing financial permission/);
  });

  it('denies master-billing delegate on billing:pricing:write (delegate not allowed)', async () => {
    await expect(
      assertBillingFinancialPermissionSlug(
        'billing:pricing:write',
        {
          id: 'delegate-1',
          platformRole: 'USER',
          platformPermissions: [MASTER_BILLING_PLATFORM_PERMISSION],
        },
        {},
        prisma as never,
        { hasActiveMasterBillingGrant: jest.fn().mockResolvedValue(true) },
      ),
    ).rejects.toThrow(/Master administrator required/);
  });

  it('allows master-billing delegate on billing:contract:write when grant + JWT claim present', async () => {
    await expect(
      assertBillingFinancialPermissionSlug(
        'billing:contract:write',
        {
          id: 'delegate-1',
          platformRole: 'USER',
          platformPermissions: [MASTER_BILLING_PLATFORM_PERMISSION],
        },
        {},
        prisma as never,
        { hasActiveMasterBillingGrant: jest.fn().mockResolvedValue(true) },
      ),
    ).resolves.toBeUndefined();
  });
});

describe('Billing permissions matrix — payment action mapping', () => {
  it('maps customer payment management to payments.write not billing.write', () => {
    expect(PAYMENT_PERMISSION_REQUIREMENTS['payments.create']).toEqual({
      module: 'payments',
      level: 'write',
    });
    expect(PAYMENT_PERMISSION_REQUIREMENTS['payments.connect.manage']).toEqual({
      module: 'payments-connect',
      level: 'manage',
    });
  });

  it('keeps SaaS billing separate from end-customer payment modules in org_admin template', () => {
    const permissions = normalizeMembershipPermissions(templateByKey('org_admin').permissions);
    expect(evaluateModulePermission(permissions, 'billing', 'write')).toBe(true);
    expect(evaluateModulePermission(permissions, 'payments', 'write')).toBe(true);
    expect(evaluateModulePermission(permissions, 'payments-connect', 'manage')).toBe(true);
  });
});
