import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  BillingPaymentMethodStatus,
  BillingPaymentStatus,
  BillingStatus,
  BillingUsageCalculationStatus,
  InvoiceStatus,
  OrganizationStatus,
  StripeWebhookEventStatus,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  BILLING_DASHBOARD_PLATFORM_AGGREGATE_ORG_ID,
  classifyBillingDashboardOrganizationCommercial,
  isCommercialBillingDashboardOrganization,
} from './billing-dashboard-kpi-commercial';
import {
  billingDashboardStripeEnvironmentToPrismaMode,
  resolveBillingDashboardProducerStripeEnvironment,
  type BillingDashboardProducerStripeEnvironment,
} from './billing-dashboard-kpi-stripe-env';
import {
  billingKpiProducerBlockedExternal,
  billingKpiProducerInvalidWindow,
  billingKpiProducerOk,
  type BillingKpiProducerResult,
  type BillingKpiProducerWindow,
} from './billing-dashboard-kpi-producer.types';

type MoneyKpiValue = {
  readonly minorUnits: number;
  readonly currency: string;
  readonly stripeEnvironment: string;
  readonly commercialScope: string;
};

type InvoicedRecurringValue = MoneyKpiValue & { readonly invoiceCount: number };

type UsageEstimateValue = {
  readonly minorUnits: number;
  readonly currency: string;
  readonly confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNKNOWN';
};

type SimpleMoneyValue = {
  readonly minorUnits: number;
  readonly currency: string;
};

type IncidentProjectionValue = {
  readonly failedPayments?: number | null;
  readonly reconciliationDrifts?: number | null;
  readonly pastDueSubscriptions: number;
  readonly stripeSyncErrors: number;
  readonly missingPaymentMethods: number;
};

type ProductAttributionRow = {
  readonly productCode: string;
  readonly minorUnits: number;
  readonly currency: string;
};

type ReconciliationDriftCountValue = {
  readonly driftCount: number;
};

@Injectable()
export class BillingDashboardKpiFinancialReader {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private resolveStripeEnvironment(): BillingDashboardProducerStripeEnvironment {
    const key =
      this.config.get<string>('STRIPE_SECRET_KEY') ??
      process.env.STRIPE_SECRET_KEY ??
      null;
    return resolveBillingDashboardProducerStripeEnvironment(key);
  }

  private assertValidWindow(window: BillingKpiProducerWindow): BillingKpiProducerResult<never> | null {
    if (!(window.start instanceof Date) || Number.isNaN(window.start.getTime())) {
      return billingKpiProducerInvalidWindow('window.start must be a valid Date');
    }
    if (!(window.end instanceof Date) || Number.isNaN(window.end.getTime())) {
      return billingKpiProducerInvalidWindow('window.end must be a valid Date');
    }
    if (window.end.getTime() <= window.start.getTime()) {
      return billingKpiProducerInvalidWindow('window.end must be after window.start');
    }
    return null;
  }

  private async resolveCommercialOrganizationIds(): Promise<string[]> {
    const orgs = await this.prisma.organization.findMany({
      where: { status: OrganizationStatus.ACTIVE },
      select: { id: true },
    });
    return orgs.map((o) => o.id).filter((id) => isCommercialBillingDashboardOrganization(id));
  }

  private commercialScopeLabel(): string {
    return 'COMMERCIAL';
  }

  async getContractedMrr(window: BillingKpiProducerWindow): Promise<BillingKpiProducerResult<MoneyKpiValue>> {
    const invalid = this.assertValidWindow(window);
    if (invalid) {
      return invalid;
    }
    const stripeEnvironment = this.resolveStripeEnvironment();
    const stripeMode = billingDashboardStripeEnvironmentToPrismaMode(stripeEnvironment);
    if (!stripeMode) {
      return billingKpiProducerBlockedExternal('Stripe environment not configured for billing KPI producer');
    }

    const commercialOrgIds = await this.resolveCommercialOrganizationIds();
    if (commercialOrgIds.length === 0) {
      return billingKpiProducerOk({
        minorUnits: 0,
        currency: 'EUR',
        stripeEnvironment,
        commercialScope: this.commercialScopeLabel(),
      });
    }

    const subs = await this.prisma.billingSubscription.findMany({
      where: {
        organizationId: { in: commercialOrgIds },
        stripeMode,
        status: { in: [BillingStatus.ACTIVE, BillingStatus.TRIALING] },
      },
      include: {
        invoices: {
          where: { status: InvoiceStatus.PAID },
          orderBy: { invoiceDate: 'desc' },
          take: 1,
        },
      },
    });

    let minorUnits = 0;
    let currency = 'EUR';
    for (const sub of subs) {
      const latestPaid = sub.invoices[0];
      if (!latestPaid) {
        continue;
      }
      minorUnits += latestPaid.amountCents;
      currency = latestPaid.currency.trim().toUpperCase() || currency;
    }

    return billingKpiProducerOk({
      minorUnits,
      currency,
      stripeEnvironment,
      commercialScope: this.commercialScopeLabel(),
    });
  }

  async getInvoicedRecurring(
    window: BillingKpiProducerWindow,
  ): Promise<BillingKpiProducerResult<InvoicedRecurringValue>> {
    const invalid = this.assertValidWindow(window);
    if (invalid) {
      return invalid;
    }
    const stripeEnvironment = this.resolveStripeEnvironment();
    const stripeMode = billingDashboardStripeEnvironmentToPrismaMode(stripeEnvironment);
    if (!stripeMode) {
      return billingKpiProducerBlockedExternal('Stripe environment not configured for billing KPI producer');
    }

    const commercialOrgIds = await this.resolveCommercialOrganizationIds();
    if (commercialOrgIds.length === 0) {
      return billingKpiProducerOk({
        minorUnits: 0,
        currency: 'EUR',
        stripeEnvironment,
        commercialScope: this.commercialScopeLabel(),
        invoiceCount: 0,
      });
    }

    const invoices = await this.prisma.billingInvoice.findMany({
      where: {
        stripeMode,
        invoiceDate: { gte: window.start, lte: window.end },
        status: { in: [InvoiceStatus.PAID, InvoiceStatus.OPEN] },
        subscription: { organizationId: { in: commercialOrgIds } },
      },
      select: { amountCents: true, currency: true, id: true },
    });

    let minorUnits = 0;
    let currency = 'EUR';
    const invoiceIds = new Set<string>();
    for (const inv of invoices) {
      invoiceIds.add(inv.id);
      minorUnits += inv.amountCents;
      currency = inv.currency.trim().toUpperCase() || currency;
    }

    return billingKpiProducerOk({
      minorUnits,
      currency,
      stripeEnvironment,
      commercialScope: this.commercialScopeLabel(),
      invoiceCount: invoiceIds.size,
    });
  }

  async getUsageEstimate(window: BillingKpiProducerWindow): Promise<BillingKpiProducerResult<UsageEstimateValue>> {
    const invalid = this.assertValidWindow(window);
    if (invalid) {
      return invalid;
    }
    const commercialOrgIds = await this.resolveCommercialOrganizationIds();
    if (commercialOrgIds.length === 0) {
      return billingKpiProducerOk({
        minorUnits: 0,
        currency: 'EUR',
        confidence: 'UNKNOWN',
      });
    }

    const snapshots = await this.prisma.billingUsageSnapshot.findMany({
      where: {
        organizationId: { in: commercialOrgIds },
        periodStart: { gte: window.start },
        periodEnd: { lte: window.end },
        calculationStatus: BillingUsageCalculationStatus.OK,
        invoiceLines: { none: {} },
      },
      select: { totalCents: true, currency: true, lockedAt: true },
    });

    let minorUnits = 0;
    let currency = 'EUR';
    let lockedCount = 0;
    for (const row of snapshots) {
      if (row.totalCents == null) {
        continue;
      }
      minorUnits += row.totalCents;
      currency = row.currency.trim().toUpperCase() || currency;
      if (row.lockedAt != null) {
        lockedCount += 1;
      }
    }

    const confidence =
      snapshots.length === 0
        ? 'UNKNOWN'
        : lockedCount === snapshots.length
          ? 'HIGH'
          : lockedCount > 0
            ? 'MEDIUM'
            : 'LOW';

    return billingKpiProducerOk({
      minorUnits,
      currency,
      confidence,
    });
  }

  async getCollectedCash(window: BillingKpiProducerWindow): Promise<BillingKpiProducerResult<SimpleMoneyValue>> {
    const invalid = this.assertValidWindow(window);
    if (invalid) {
      return invalid;
    }
    const stripeEnvironment = this.resolveStripeEnvironment();
    const stripeMode = billingDashboardStripeEnvironmentToPrismaMode(stripeEnvironment);
    if (!stripeMode) {
      return billingKpiProducerBlockedExternal('Stripe environment not configured for billing KPI producer');
    }

    const commercialOrgIds = await this.resolveCommercialOrganizationIds();
    if (commercialOrgIds.length === 0) {
      return billingKpiProducerOk({ minorUnits: 0, currency: 'EUR' });
    }

    const payments = await this.prisma.billingPayment.findMany({
      where: {
        status: BillingPaymentStatus.SUCCEEDED,
        stripeMode,
        succeededAt: { gte: window.start, lte: window.end },
        invoice: { subscription: { organizationId: { in: commercialOrgIds } } },
      },
      select: { amountCents: true, currency: true },
    });

    let minorUnits = 0;
    let currency = 'EUR';
    for (const payment of payments) {
      minorUnits += payment.amountCents;
      currency = payment.currency.trim().toUpperCase() || currency;
    }

    return billingKpiProducerOk({ minorUnits, currency });
  }

  async getReceivables(asOf: Date): Promise<BillingKpiProducerResult<SimpleMoneyValue>> {
    if (!(asOf instanceof Date) || Number.isNaN(asOf.getTime())) {
      return billingKpiProducerInvalidWindow('asOf must be a valid Date');
    }

    const commercialOrgIds = await this.resolveCommercialOrganizationIds();
    if (commercialOrgIds.length === 0) {
      return billingKpiProducerOk({ minorUnits: 0, currency: 'EUR' });
    }

    const openInvoices = await this.prisma.billingInvoice.findMany({
      where: {
        status: InvoiceStatus.OPEN,
        invoiceDate: { lte: asOf },
        subscription: { organizationId: { in: commercialOrgIds } },
      },
      select: {
        amountRemainingCents: true,
        amountDueCents: true,
        amountCents: true,
        currency: true,
      },
    });

    let minorUnits = 0;
    let currency = 'EUR';
    for (const inv of openInvoices) {
      const balance =
        inv.amountRemainingCents ?? inv.amountDueCents ?? inv.amountCents;
      minorUnits += Math.max(0, balance);
      currency = inv.currency.trim().toUpperCase() || currency;
    }

    return billingKpiProducerOk({ minorUnits, currency });
  }

  async getReconciliationDriftCount(asOf: Date): Promise<BillingKpiProducerResult<ReconciliationDriftCountValue>> {
    if (!(asOf instanceof Date) || Number.isNaN(asOf.getTime())) {
      return billingKpiProducerInvalidWindow('asOf must be a valid Date');
    }

    const stripeEnvironment = this.resolveStripeEnvironment();
    const stripeMode = billingDashboardStripeEnvironmentToPrismaMode(stripeEnvironment);
    if (!stripeMode) {
      return billingKpiProducerBlockedExternal('Stripe environment not configured for billing KPI producer');
    }

    const commercialOrgIds = await this.resolveCommercialOrganizationIds();
    if (commercialOrgIds.length === 0) {
      return billingKpiProducerOk({ driftCount: 0 });
    }

    const driftCount = await this.prisma.billingReconciliationDrift.count({
      where: {
        detectedAt: { lte: asOf },
        OR: [{ resolvedAt: null }, { resolvedAt: { gt: asOf } }],
        organizationId: { in: commercialOrgIds },
        stripeMode,
      },
    });

    return billingKpiProducerOk({ driftCount });
  }

  async getCommercialClassification(orgId: string): Promise<
    BillingKpiProducerResult<
      ReturnType<typeof classifyBillingDashboardOrganizationCommercial>
    >
  > {
    const trimmed = orgId?.trim() ?? '';
    if (!trimmed) {
      return billingKpiProducerInvalidWindow('orgId is required');
    }
    if (trimmed !== BILLING_DASHBOARD_PLATFORM_AGGREGATE_ORG_ID) {
      const exists = await this.prisma.organization.findUnique({
        where: { id: trimmed },
        select: { id: true },
      });
      if (!exists) {
        return { ok: false, error: { code: 'NOT_FOUND', message: 'Organization not found' } };
      }
    }

    return billingKpiProducerOk(classifyBillingDashboardOrganizationCommercial(trimmed));
  }

  private resolveInvoiceLineProductCode(line: {
    subscriptionItem: { billingProduct: { key: string } } | null;
    productSnapshotJson: unknown;
  }): string {
    const fromCatalog = line.subscriptionItem?.billingProduct?.key?.trim();
    if (fromCatalog) {
      return fromCatalog;
    }
    const snapshot = line.productSnapshotJson;
    if (snapshot && typeof snapshot === 'object' && snapshot !== null) {
      const record = snapshot as Record<string, unknown>;
      for (const field of ['productKey', 'productCode', 'key'] as const) {
        const value = record[field];
        if (typeof value === 'string' && value.trim().length > 0) {
          return value.trim();
        }
      }
    }
    return 'UNKNOWN';
  }

  async getProductAttribution(
    window: BillingKpiProducerWindow,
  ): Promise<BillingKpiProducerResult<readonly ProductAttributionRow[]>> {
    const invalid = this.assertValidWindow(window);
    if (invalid) {
      return invalid;
    }
    const stripeEnvironment = this.resolveStripeEnvironment();
    const stripeMode = billingDashboardStripeEnvironmentToPrismaMode(stripeEnvironment);
    if (!stripeMode) {
      return billingKpiProducerBlockedExternal('Stripe environment not configured for billing KPI producer');
    }

    const commercialOrgIds = await this.resolveCommercialOrganizationIds();
    if (commercialOrgIds.length === 0) {
      return billingKpiProducerOk([]);
    }

    const lines = await this.prisma.billingInvoiceLine.findMany({
      where: {
        invoice: {
          stripeMode,
          invoiceDate: { gte: window.start, lte: window.end },
          status: { in: [InvoiceStatus.PAID, InvoiceStatus.OPEN] },
          subscription: { organizationId: { in: commercialOrgIds } },
        },
      },
      select: {
        totalCents: true,
        productSnapshotJson: true,
        invoice: { select: { currency: true } },
        subscriptionItem: {
          select: { billingProduct: { select: { key: true } } },
        },
      },
    });

    const buckets = new Map<string, ProductAttributionRow>();
    for (const line of lines) {
      const productCode = this.resolveInvoiceLineProductCode(line);
      const currency = (line.invoice.currency ?? 'EUR').trim().toUpperCase() || 'EUR';
      const key = `${productCode}\0${currency}`;
      const existing = buckets.get(key);
      if (existing) {
        buckets.set(key, {
          productCode,
          currency,
          minorUnits: existing.minorUnits + line.totalCents,
        });
      } else {
        buckets.set(key, { productCode, currency, minorUnits: line.totalCents });
      }
    }

    const rows = [...buckets.values()].sort((a, b) => {
      const byCode = a.productCode.localeCompare(b.productCode);
      return byCode !== 0 ? byCode : a.currency.localeCompare(b.currency);
    });

    return billingKpiProducerOk(rows);
  }

  async getBillingIncidentProjection(): Promise<BillingKpiProducerResult<IncidentProjectionValue>> {
    const stripeEnvironment = this.resolveStripeEnvironment();
    const stripeMode = billingDashboardStripeEnvironmentToPrismaMode(stripeEnvironment);
    if (!stripeMode) {
      return billingKpiProducerBlockedExternal('Stripe environment not configured for billing KPI producer');
    }

    const commercialOrgIds = await this.resolveCommercialOrganizationIds();
    if (commercialOrgIds.length === 0) {
      return billingKpiProducerOk({
        failedPayments: 0,
        reconciliationDrifts: 0,
        pastDueSubscriptions: 0,
        stripeSyncErrors: 0,
        missingPaymentMethods: 0,
      });
    }

    const [
      failedPayments,
      reconciliationDrifts,
      pastDueSubscriptions,
      stripeSyncErrors,
      missingPaymentMethods,
    ] = await Promise.all([
      this.prisma.billingPayment.count({
        where: {
          status: BillingPaymentStatus.FAILED,
          stripeMode,
          invoice: { subscription: { organizationId: { in: commercialOrgIds } } },
        },
      }),
      this.prisma.billingReconciliationDrift.count({
        where: {
          resolvedAt: null,
          organizationId: { in: commercialOrgIds },
          stripeMode,
        },
      }),
      this.prisma.billingSubscription.count({
        where: {
          status: BillingStatus.PAST_DUE,
          stripeMode,
          organizationId: { in: commercialOrgIds },
        },
      }),
      this.prisma.stripeWebhookEvent.count({
        where: { status: StripeWebhookEventStatus.FAILED },
      }),
      this.countCommercialOrgsMissingPaymentMethod(commercialOrgIds, stripeMode),
    ]);

    return billingKpiProducerOk({
      failedPayments,
      reconciliationDrifts,
      pastDueSubscriptions,
      stripeSyncErrors,
      missingPaymentMethods,
    });
  }

  private async countCommercialOrgsMissingPaymentMethod(
    commercialOrgIds: string[],
    stripeMode: NonNullable<ReturnType<typeof billingDashboardStripeEnvironmentToPrismaMode>>,
  ): Promise<number> {
    const activeSubs = await this.prisma.billingSubscription.findMany({
      where: {
        organizationId: { in: commercialOrgIds },
        stripeMode,
        status: { in: [BillingStatus.ACTIVE, BillingStatus.TRIALING] },
      },
      select: { organizationId: true },
      distinct: ['organizationId'],
    });

    let missing = 0;
    for (const { organizationId } of activeSubs) {
      const pm = await this.prisma.billingPaymentMethod.findFirst({
        where: {
          organizationId,
          stripeMode,
          status: BillingPaymentMethodStatus.ACTIVE,
        },
      });
      if (!pm) {
        missing += 1;
      }
    }
    return missing;
  }
}