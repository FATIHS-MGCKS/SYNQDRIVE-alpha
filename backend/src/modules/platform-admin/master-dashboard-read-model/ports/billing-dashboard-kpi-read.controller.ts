import { Controller, Get, Inject, UseGuards } from '@nestjs/common';
import { MasterBillingGuard } from '@shared/auth/master-billing.guard';
import { RequireMasterBilling } from '@shared/decorators/require-master-billing.decorator';
import { BILLING_DASHBOARD_KPI_PORT, type BillingDashboardKpiPort } from './billing-dashboard-kpi.port';
import { BILLING_DASHBOARD_KPI_PORT_CONTRACT_VERSION } from './billing-dashboard-kpi.types';

/** P5-IAM-02 — read-only KPI port probe; master-billing delegate or MASTER_ADMIN (via MasterBillingGuard). */
@Controller('admin/dashboard/read-model/v2/billing-kpi')
@UseGuards(MasterBillingGuard)
export class BillingDashboardKpiReadController {
  constructor(
    @Inject(BILLING_DASHBOARD_KPI_PORT)
    private readonly billingKpiPort: BillingDashboardKpiPort,
  ) {}

  @Get('port-status')
  @RequireMasterBilling()
  async getPortStatus() {
    const sample = await this.billingKpiPort.getProductAttribution({
      start: new Date(Date.now() - 86_400_000),
      end: new Date(),
    });
    return {
      contractVersion: BILLING_DASHBOARD_KPI_PORT_CONTRACT_VERSION,
      availability: sample.ok ? 'READY' : 'BLOCKED_EXTERNAL',
      errorCode: sample.ok ? null : sample.error.code,
    };
  }
}