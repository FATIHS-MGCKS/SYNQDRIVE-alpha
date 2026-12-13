import { Inject, Injectable } from '@nestjs/common';
import { BILLING_DASHBOARD_KPI_PORT, type BillingDashboardKpiPort } from '../ports/billing-dashboard-kpi.port';
import type {
  BillingDashboardCollectedCashKpi,
  BillingDashboardCommercialClassification,
  BillingDashboardInvoicedRecurringKpi,
  BillingDashboardKpiResult,
  BillingDashboardMoneyKpi,
  BillingDashboardReceivablesKpi,
  BillingDashboardProductAttributionRow,
  BillingDashboardReconciliationDriftKpi,
  BillingDashboardUsageEstimateKpi,
} from '../ports/billing-dashboard-kpi.types';
import {
  isMasterDashboardSupportedDisplayCurrency,
  normalizeMasterDashboardCommercialScope,
  normalizeMasterDashboardStripeEnvironment,
} from './master-dashboard-financial-currency.util';
import { resolveMasterDashboardFinancialKpiWindowUtcMonth } from './master-dashboard-financial-kpi-window.util';
import {
  MASTER_DASHBOARD_FINANCIAL_SECTION_CONTRACT_VERSION,
  MASTER_DASHBOARD_PLATFORM_BILLING_CONTEXT_ORG_ID,
  type MasterDashboardFinancialCommercialClassificationKpiV1,
  type MasterDashboardFinancialInvoicedRecurringKpiV1,
  type MasterDashboardFinancialKpiDisplayState,
  type MasterDashboardFinancialMoneyKpiV1,
  type MasterDashboardFinancialProductAttributionKpiV1,
  type MasterDashboardFinancialProductAttributionRowV1,
  type MasterDashboardFinancialReconciliationDriftKpiV1,
  type MasterDashboardFinancialSectionPayloadV1,
  type MasterDashboardFinancialSectionReadResult,
  type MasterDashboardFinancialSimpleMoneyKpiV1,
  type MasterDashboardFinancialUsageEstimateKpiV1,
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

    const [
      contractedMrrResult,
      invoicedResult,
      usageEstimateResult,
      collectedCashResult,
      receivablesResult,
      reconciliationDriftResult,
      commercialClassificationResult,
      productAttributionResult,
    ] = await Promise.all([
      this.billingKpiPort.getContractedMrr(window),
      this.billingKpiPort.getInvoicedRecurring(window),
      this.billingKpiPort.getUsageEstimate(window),
      this.billingKpiPort.getCollectedCash(window),
      this.billingKpiPort.getReceivables(evaluationNow),
      this.billingKpiPort.getReconciliationDriftCount(evaluationNow),
      this.billingKpiPort.getCommercialClassification(MASTER_DASHBOARD_PLATFORM_BILLING_CONTEXT_ORG_ID),
      this.billingKpiPort.getProductAttribution(window),
    ]);

    const contractedMrr = mapMoneyKpi(contractedMrrResult);
    const invoicedRecurring = mapInvoicedKpi(invoicedResult);
    const usageEstimate = mapUsageEstimateKpi(usageEstimateResult);
    const collectedCash = mapSimpleMoneyKpi(collectedCashResult);
    const receivables = mapSimpleMoneyKpi(receivablesResult);
    const reconciliationDrift = mapReconciliationDriftKpi(reconciliationDriftResult);
    const commercialClassification = mapCommercialClassificationKpi(commercialClassificationResult);
    const productAttribution = mapProductAttributionKpi(productAttributionResult);

    const availability = resolveSectionAvailability([
      contractedMrr,
      invoicedRecurring,
      usageEstimate,
      collectedCash,
      receivables,
      reconciliationDrift,
    ]);

    if (availability === 'BLOCKED_EXTERNAL' || availability === 'UNAVAILABLE') {
      return { availability, payload: null };
    }

    const payload: MasterDashboardFinancialSectionPayloadV1 = {
      contractVersion: MASTER_DASHBOARD_FINANCIAL_SECTION_CONTRACT_VERSION,
      window: { start: window.start.toISOString(), end: window.end.toISOString() },
      asOf: evaluationNow.toISOString(),
      contractedMrr,
      invoicedRecurring,
      usageEstimate,
      collectedCash,
      receivables,
      reconciliationDrift,
      commercialClassification,
      productAttribution,
    };

    return { availability: 'READY', payload };
  }
}

function mapProductAttributionKpi(
  result: BillingDashboardKpiResult<readonly BillingDashboardProductAttributionRow[]>,
): MasterDashboardFinancialProductAttributionKpiV1 {
  if (!result.ok) {
    const displayState: MasterDashboardFinancialKpiDisplayState =
      result.error.code === 'BLOCKED_EXTERNAL' ? 'BLOCKED_EXTERNAL' : 'UNAVAILABLE';
    return { rows: null, displayState };
  }

  const mapped: MasterDashboardFinancialProductAttributionRowV1[] = [];
  for (const row of result.value) {
    const productCode = row.productCode?.trim() ?? '';
    if (!productCode) {
      continue;
    }
    if (!isMasterDashboardSupportedDisplayCurrency(row.currency)) {
      continue;
    }
    mapped.push({
      productCode,
      minorUnits: row.minorUnits,
      currency: row.currency.trim().toUpperCase(),
    });
  }

  if (result.value.length > 0 && mapped.length === 0) {
    return { rows: null, displayState: 'HIDDEN_UNSUPPORTED_CURRENCY' };
  }

  return { rows: mapped, displayState: 'READY' };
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
      commercialScope: 'UNKNOWN',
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
      commercialScope: normalizeMasterDashboardCommercialScope(v.commercialScope),
      displayState: 'HIDDEN_UNSUPPORTED_CURRENCY',
    };
  }
  return {
    minorUnits: v.minorUnits,
    currency: v.currency.trim().toUpperCase(),
    stripeEnvironment,
    commercialScope: normalizeMasterDashboardCommercialScope(v.commercialScope),
    displayState: 'READY',
  };
}

function mapCommercialClassificationKpi(
  result: BillingDashboardKpiResult<BillingDashboardCommercialClassification>,
): MasterDashboardFinancialCommercialClassificationKpiV1 {
  if (!result.ok) {
    const displayState: MasterDashboardFinancialKpiDisplayState =
      result.error.code === 'BLOCKED_EXTERNAL' ? 'BLOCKED_EXTERNAL' : 'UNAVAILABLE';
    return { classification: 'UNKNOWN', displayState };
  }
  return {
    classification: normalizeMasterDashboardCommercialScope(result.value),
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

function mapSimpleMoneyKpi(
  result: BillingDashboardKpiResult<BillingDashboardCollectedCashKpi | BillingDashboardReceivablesKpi>,
): MasterDashboardFinancialSimpleMoneyKpiV1 {
  if (!result.ok) {
    const displayState: MasterDashboardFinancialKpiDisplayState =
      result.error.code === 'BLOCKED_EXTERNAL' ? 'BLOCKED_EXTERNAL' : 'UNAVAILABLE';
    return { minorUnits: null, currency: null, displayState };
  }
  const v = result.value;
  if (!isMasterDashboardSupportedDisplayCurrency(v.currency)) {
    return { minorUnits: null, currency: null, displayState: 'HIDDEN_UNSUPPORTED_CURRENCY' };
  }
  return {
    minorUnits: v.minorUnits,
    currency: v.currency.trim().toUpperCase(),
    displayState: 'READY',
  };
}

function mapUsageEstimateKpi(
  result: BillingDashboardKpiResult<BillingDashboardUsageEstimateKpi>,
): MasterDashboardFinancialUsageEstimateKpiV1 {
  if (!result.ok) {
    const displayState: MasterDashboardFinancialKpiDisplayState =
      result.error.code === 'BLOCKED_EXTERNAL' ? 'BLOCKED_EXTERNAL' : 'UNAVAILABLE';
    return { minorUnits: null, currency: null, confidence: null, displayState };
  }
  const v = result.value;
  if (!isMasterDashboardSupportedDisplayCurrency(v.currency)) {
    return {
      minorUnits: null,
      currency: null,
      confidence: null,
      displayState: 'HIDDEN_UNSUPPORTED_CURRENCY',
    };
  }
  const confidence = normalizeUsageConfidence(v.confidence);
  return {
    minorUnits: v.minorUnits,
    currency: v.currency.trim().toUpperCase(),
    confidence,
    displayState: 'READY',
  };
}

function mapReconciliationDriftKpi(
  result: BillingDashboardKpiResult<BillingDashboardReconciliationDriftKpi>,
): MasterDashboardFinancialReconciliationDriftKpiV1 {
  if (!result.ok) {
    const displayState: MasterDashboardFinancialKpiDisplayState =
      result.error.code === 'BLOCKED_EXTERNAL' ? 'BLOCKED_EXTERNAL' : 'UNAVAILABLE';
    return { driftCount: null, displayState };
  }
  return {
    driftCount: result.value.driftCount,
    displayState: 'READY',
  };
}

function normalizeUsageConfidence(
  raw: BillingDashboardUsageEstimateKpi['confidence'],
): MasterDashboardFinancialUsageEstimateKpiV1['confidence'] {
  const n = (raw ?? 'UNKNOWN').toString().trim().toUpperCase();
  if (n === 'HIGH' || n === 'MEDIUM' || n === 'LOW') {
    return n;
  }
  return 'UNKNOWN';
}

function resolveSectionAvailability(
  kpis: Array<{ displayState: MasterDashboardFinancialKpiDisplayState }>,
): MasterDashboardFinancialSectionReadResult['availability'] {
  const states = kpis.map((k) => k.displayState);
  if (states.every((s) => s === 'BLOCKED_EXTERNAL')) {
    return 'BLOCKED_EXTERNAL';
  }
  if (states.every((s) => s === 'UNAVAILABLE' || s === 'BLOCKED_EXTERNAL')) {
    return 'UNAVAILABLE';
  }
  return 'READY';
}