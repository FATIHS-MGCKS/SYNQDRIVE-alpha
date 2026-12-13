import { Inject, Injectable } from '@nestjs/common';
import { BILLING_DASHBOARD_KPI_PORT, type BillingDashboardKpiPort } from '../ports/billing-dashboard-kpi.port';
import type {
  BillingDashboardInvoicedRecurringKpi,
  BillingDashboardKpiResult,
  BillingDashboardMoneyKpi,
} from '../ports/billing-dashboard-kpi.types';
import {
  isMasterDashboardSupportedDisplayCurrency,
  normalizeMasterDashboardStripeEnvironment,
} from './master-dashboard-financial-currency.util';
import { resolveMasterDashboardFinancialKpiWindowUtcMonth } from './master-dashboard-financial-kpi-window.util';
import {
  MASTER_DASHBOARD_FINANCIAL_SECTION_CONTRACT_VERSION,
  type MasterDashboardFinancialInvoicedRecurringKpiV1,
  type MasterDashboardFinancialKpiDisplayState,
  type MasterDashboardFinancialMoneyKpiV1,
  type MasterDashboardFinancialSectionPayloadV1,
  type MasterDashboardFinancialSectionReadResult,
} from './master-dashboard-financial-section.types';

@Injectable()
export class MasterDashboardFinancialSectionReader {
  constructor(
    @Inject(BILLING_DASHBOARD_KPI_PORT)
    private readonly billingKpiPort: BillingDashboardKpiPort,
  ) {}

  async readBillingSnapshotSection(options: {
    evaluationNow?: Date;
  } = {}): Promise<MasterDashboardFinancialSectionReadResult> {
    const evaluationNow = options.evaluationNow ?? new Date();
    const window = resolveMasterDashboardFinancialKpiWindowUtcMonth(evaluationNow);

    const [contractedMrrResult, invoicedResult] = await Promise.all([
      this.billingKpiPort.getContractedMrr(window),
      this.billingKpiPort.getInvoicedRecurring(window),
    ]);

    const contractedMrr = mapMoneyKpi(contractedMrrResult);
    const invoicedRecurring = mapInvoicedKpi(invoicedResult);
    const availability = resolveSectionAvailability(contractedMrr, invoicedRecurring);

    if (availability === 'BLOCKED_EXTERNAL') {
      return { availability, payload: null };
    }

    if (availability === 'UNAVAILABLE') {
      return { availability, payload: null };
    }

    const payload: MasterDashboardFinancialSectionPayloadV1 = {
      contractVersion: MASTER_DASHBOARD_FINANCIAL_SECTION_CONTRACT_VERSION,
      window: { start: window.start.toISOString(), end: window.end.toISOString() },
      contractedMrr,
      invoicedRecurring,
    };

    return { availability: 'READY', payload };
  }
}

function mapMoneyKpi(
  result: BillingDashboardKpiResult<BillingDashboardMoneyKpi>,
): MasterDashboardFinancialMoneyKpiV1 {
  if (!result.ok) {
    const displayState: MasterDashboardFinancialKpiDisplayState =
      result.error.code === 'BLOCKED_EXTERNAL' ? 'BLOCKED_EXTERNAL' : 'UNAVAILABLE';
    return {
      minorUnits: null,
      currency: null,
      stripeEnvironment: 'UNKNOWN',
      commercialScope: '',
      displayState,
    };
  }
  const v = result.value;
  const stripeEnvironment = normalizeMasterDashboardStripeEnvironment(v.stripeEnvironment);
  if (!isMasterDashboardSupportedDisplayCurrency(v.currency)) {
    return {
      minorUnits: null,
      currency: null,
      stripeEnvironment,
      commercialScope: v.commercialScope,
      displayState: 'HIDDEN_UNSUPPORTED_CURRENCY',
    };
  }
  return {
    minorUnits: v.minorUnits,
    currency: v.currency.trim().toUpperCase(),
    stripeEnvironment,
    commercialScope: v.commercialScope,
    displayState: 'READY',
  };
}

function mapInvoicedKpi(
  result: BillingDashboardKpiResult<BillingDashboardInvoicedRecurringKpi>,
): MasterDashboardFinancialInvoicedRecurringKpiV1 {
  const base = mapMoneyKpi(result);
  if (!result.ok) {
    return { ...base, invoiceCount: null };
  }
  return {
    ...base,
    invoiceCount: result.value.invoiceCount,
  };
}

function resolveSectionAvailability(
  contractedMrr: MasterDashboardFinancialMoneyKpiV1,
  invoicedRecurring: MasterDashboardFinancialInvoicedRecurringKpiV1,
): MasterDashboardFinancialSectionReadResult['availability'] {
  const states = [contractedMrr.displayState, invoicedRecurring.displayState];
  if (states.every((s) => s === 'BLOCKED_EXTERNAL')) {
    return 'BLOCKED_EXTERNAL';
  }
  if (states.every((s) => s === 'UNAVAILABLE' || s === 'BLOCKED_EXTERNAL')) {
    return 'UNAVAILABLE';
  }
  return 'READY';
}