import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { RequireMasterBilling } from '@shared/decorators/require-master-billing.decorator';
import { BILLING_DASHBOARD_KPI_NORMATIVE_CONTRACT_VERSION } from './billing-dashboard-kpi-contract.version';
import type { BillingKpiProducerResult } from './billing-dashboard-kpi-producer.types';
import { BillingDashboardKpiProducerService } from './billing-dashboard-kpi-producer.service';

function serializePortResult<T>(result: BillingKpiProducerResult<T>) {
  if (result.ok) {
    return { ok: true as const, value: result.value };
  }
  return { ok: false as const, error: result.error };
}

function parseIsoDate(name: string, raw: string | undefined): Date {
  if (!raw?.trim()) {
    throw new BadRequestException(`${name} is required (ISO-8601)`);
  }
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) {
    throw new BadRequestException(`${name} must be a valid ISO-8601 timestamp`);
  }
  return date;
}

/** BILLING-KPI-PR5 — versioned producer HTTP reads (P5-IAM-02); billing module owns routes per amendment §4. */
@Controller('admin/billing/dashboard-kpi/v1')
@UseGuards(MasterBillingGuard)
@RequireMasterBilling()
export class BillingDashboardKpiReadController {
  constructor(private readonly producer: BillingDashboardKpiProducerService) {}

  @Get('port-status')
  async getPortStatus() {
    const sample = await this.producer.getReconciliationDriftCount(new Date());
    return {
      contractVersion: BILLING_DASHBOARD_KPI_NORMATIVE_CONTRACT_VERSION,
      producerRouteVersion: 'v1',
      availability: sample.ok ? 'READY' : 'BLOCKED_EXTERNAL',
      errorCode: sample.ok ? null : sample.error.code,
    };
  }

  @Get('financial-snapshot')
  async getFinancialSnapshot(
    @Query('windowStart') windowStart: string | undefined,
    @Query('windowEnd') windowEnd: string | undefined,
    @Query('asOf') asOfRaw: string | undefined,
  ) {
    const start = parseIsoDate('windowStart', windowStart);
    const end = parseIsoDate('windowEnd', windowEnd);
    const asOf = asOfRaw?.trim() ? parseIsoDate('asOf', asOfRaw) : end;
    const window = { start, end };

    const [
      contractedMrr,
      invoicedRecurring,
      usageEstimate,
      collectedCash,
      receivables,
      reconciliationDrift,
      productAttribution,
    ] = await Promise.all([
      this.producer.getContractedMrr(window),
      this.producer.getInvoicedRecurring(window),
      this.producer.getUsageEstimate(window),
      this.producer.getCollectedCash(window),
      this.producer.getReceivables(asOf),
      this.producer.getReconciliationDriftCount(asOf),
      this.producer.getProductAttribution(window),
    ]);

    return {
      contractVersion: BILLING_DASHBOARD_KPI_NORMATIVE_CONTRACT_VERSION,
      window: { start: start.toISOString(), end: end.toISOString() },
      asOf: asOf.toISOString(),
      contractedMrr: serializePortResult(contractedMrr),
      invoicedRecurring: serializePortResult(invoicedRecurring),
      usageEstimate: serializePortResult(usageEstimate),
      collectedCash: serializePortResult(collectedCash),
      receivables: serializePortResult(receivables),
      reconciliationDrift: serializePortResult(reconciliationDrift),
      productAttribution: serializePortResult(productAttribution),
    };
  }

  @Get('commercial-classification/:orgId')
  async getCommercialClassification(@Param('orgId') orgId: string) {
    const result = await this.producer.getCommercialClassification(orgId.trim());
    return {
      contractVersion: BILLING_DASHBOARD_KPI_NORMATIVE_CONTRACT_VERSION,
      orgId: orgId.trim(),
      classification: serializePortResult(result),
    };
  }
}