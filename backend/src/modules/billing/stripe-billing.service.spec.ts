import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StripeBillingService } from './stripe-billing.service';
import * as stripeClientUtil from './stripe-client.util';

describe('StripeBillingService', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let prisma: any;
  prisma = {
    organization: { findUnique: jest.fn() },
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(prisma),
    ),
    billingSubscription: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    billingPaymentMethod: {
      upsert: jest.fn(),
      updateMany: jest.fn(),
    },
  };

  const billableVehiclesService = {
    getBillableConnectedVehiclesForOrganization: jest.fn(),
  };

  const configService = {
    get: jest.fn((key: string, fallback?: unknown) => {
      const map: Record<string, unknown> = {
        'stripe.secretKey': 'sk_test_123',
        'stripe.webhookSecret': 'whsec_test',
        'stripe.portalReturnUrl': 'http://localhost:5173/rental/settings',
        'stripe.defaultPriceId': '',
        'app.corsOrigins': ['http://localhost:5173'],
      };
      return map[key] ?? fallback;
    }),
  } as unknown as ConfigService;

  let service: StripeBillingService;

  const stripeMock = {
    customers: {
      create: jest.fn(),
      retrieve: jest.fn(),
    },
    billingPortal: {
      sessions: { create: jest.fn() },
    },
    setupIntents: { create: jest.fn() },
    paymentMethods: { list: jest.fn() },
    subscriptions: {
      retrieve: jest.fn(),
      list: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  const catalogMappings = {
    resolveStripePrice: jest.fn(),
    getRuntimeStripeMode: jest.fn(() => 'TEST'),
  };

  const subscriptionOrchestrator = {
    syncOrganizationSubscription: jest.fn(),
  };

  const paymentMethods = {
    createCustomerPortalSession: jest.fn(),
    createSetupIntent: jest.fn(),
    syncPaymentMethods: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new StripeBillingService(
      prisma as never,
      configService,
      billableVehiclesService as never,
      catalogMappings as never,
      subscriptionOrchestrator as never,
      paymentMethods as never,
    );
    jest.spyOn(stripeClientUtil, 'getStripeClient').mockReturnValue(stripeMock as never);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('ensureCustomerForOrganization is idempotent', async () => {
    prisma.billingSubscription.findFirst
      .mockResolvedValueOnce({ stripeCustomerId: 'cus_existing' })
      .mockResolvedValueOnce({ stripeCustomerId: 'cus_existing' });

    await expect(service.ensureCustomerForOrganization('org-1')).resolves.toBe('cus_existing');
    await expect(service.ensureCustomerForOrganization('org-1')).resolves.toBe('cus_existing');
    expect(stripeMock.customers.create).not.toHaveBeenCalled();
  });

  it('creates Stripe customer and stores mapping on first ensure', async () => {
    prisma.billingSubscription.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    prisma.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      companyName: 'Acme',
      legalCompanyName: null,
      email: 'billing@acme.test',
      invoiceEmail: null,
      managerEmail: null,
      phone: null,
      address: null,
      city: null,
      state: null,
      zip: null,
      country: null,
      vatId: null,
      taxId: null,
    });
    prisma.billingSubscription.create.mockResolvedValue({
      id: 'sub-local-1',
      organizationId: 'org-1',
    });
    stripeMock.customers.create.mockResolvedValue({ id: 'cus_new' });
    prisma.billingSubscription.updateMany.mockResolvedValue({ count: 1 });

    const customerId = await service.ensureCustomerForOrganization('org-1');
    expect(customerId).toBe('cus_new');
    expect(stripeMock.customers.create).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.objectContaining({ organizationId: 'org-1' }),
      }),
      expect.objectContaining({
        idempotencyKey: 'synqdrive-sti-customer-v1-org-1',
      }),
    );
    expect(prisma.billingSubscription.updateMany).toHaveBeenCalledWith({
      where: { id: 'sub-local-1', stripeCustomerId: null },
      data: expect.objectContaining({ stripeCustomerId: 'cus_new' }),
    });
  });

  it('returns existing customer when mapping claim loses a race', async () => {
    prisma.billingSubscription.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ stripeCustomerId: 'cus_winner' });
    prisma.organization.findUnique.mockResolvedValue({
      id: 'org-1',
      companyName: 'Acme',
      legalCompanyName: null,
      email: 'billing@acme.test',
      invoiceEmail: null,
      managerEmail: null,
      phone: null,
      address: null,
      city: null,
      state: null,
      zip: null,
      country: null,
      vatId: null,
      taxId: null,
    });
    prisma.billingSubscription.create.mockResolvedValue({
      id: 'sub-local-1',
      organizationId: 'org-1',
    });
    stripeMock.customers.create.mockResolvedValue({ id: 'cus_loser' });
    prisma.billingSubscription.updateMany.mockResolvedValue({ count: 0 });

    await expect(service.ensureCustomerForOrganization('org-1')).resolves.toBe('cus_winner');
  });

  it('createCustomerPortalSession delegates to payment method service', async () => {
    paymentMethods.createCustomerPortalSession.mockResolvedValue({
      url: 'https://billing.stripe.com/session/test',
      customerId: 'cus_1',
      returnUrl: 'http://localhost:5173/rental/settings',
    });

    const result = await service.createCustomerPortalSession('org-1');
    expect(result.url).toBe('https://billing.stripe.com/session/test');
    expect(paymentMethods.createCustomerPortalSession).toHaveBeenCalledWith('org-1', undefined);
  });

  it('createSetupIntent delegates to payment method service', async () => {
    paymentMethods.createSetupIntent.mockResolvedValue({
      clientSecret: 'seti_secret_123',
      customerId: 'cus_1',
      setupIntentId: 'seti_1',
      paymentMethodType: 'card',
      stripeMode: 'TEST',
    });

    const result = await service.createSetupIntent('org-1');
    expect(result.clientSecret).toBe('seti_secret_123');
    expect(paymentMethods.createSetupIntent).toHaveBeenCalledWith('org-1');
  });

  it('rejects invalid returnUrl origin', () => {
    expect(() =>
      service.resolvePortalReturnUrl('https://evil.example/redirect'),
    ).toThrow(BadRequestException);
  });

  it('scopes organization lookup by runtime stripe mode', async () => {
    prisma.billingSubscription.findFirst.mockResolvedValue({ organizationId: 'org-1' });

    await service.findOrganizationIdByStripeCustomer('cus_1');

    expect(prisma.billingSubscription.findFirst).toHaveBeenCalledWith({
      where: { stripeCustomerId: 'cus_1', stripeMode: 'TEST' },
      select: { organizationId: true },
    });
  });

  it('persists stripeMode when applying Stripe subscription', async () => {
    prisma.billingSubscription.findFirst.mockResolvedValue({
      id: 'sub-local-1',
      stripeCustomerId: 'cus_1',
    });
    prisma.billingSubscription.update.mockResolvedValue({
      id: 'sub-local-1',
      stripeSubscriptionId: 'sub_stripe_1',
    });

    await service.applyStripeSubscription('org-1', {
      id: 'sub_stripe_1',
      customer: 'cus_1',
      status: 'active',
      current_period_start: 1_700_000_000,
      current_period_end: 1_700_086_400,
      cancel_at_period_end: false,
    } as never);

    expect(prisma.billingSubscription.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          stripeMode: 'TEST',
          stripeSubscriptionId: 'sub_stripe_1',
        }),
      }),
    );
  });

  it('syncOrganizationStripe throws when org missing', async () => {
    prisma.organization.findUnique.mockResolvedValue(null);
    await expect(service.syncOrganizationStripe('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
