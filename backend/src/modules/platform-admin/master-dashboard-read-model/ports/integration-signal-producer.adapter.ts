import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { HmDualAppConfig } from '@config/high-mobility.config';
import { PrismaService } from '@shared/database/prisma.service';
import { DimoPollStatus } from '@prisma/client';
import { DimoR9WebhookHealthService } from '../../dimo-r9-webhook-health/dimo-r9-webhook-health.service';
import type { MasterDashboardIntegrationSignalPort } from './integration-signal.port';
import {
  integrationSignalBlockedExternal,
  integrationSignalNotApplicable,
  type IntegrationSignalResult,
  type DimoPollingObservation,
  type DimoR9WebhookObservation,
  type HighMobilityIngestionObservation,
} from './integration-signal.types';
import { isHmMasterDashboardSignalProducerEnabled } from './integration-signal-hm-gate';

function isHmIngestionConfigured(config: ConfigService): boolean {
  const dual = config.get<HmDualAppConfig>('highMobility');
  if (!dual) return false;
  return dual.healthApp.oauthReady || dual.telemetryApp.oauthReady || dual.telemetryApp.mqttReady;
}

@Injectable()
export class MasterDashboardIntegrationSignalProducerAdapter
  implements MasterDashboardIntegrationSignalPort
{
  constructor(
    private readonly prisma: PrismaService,
    private readonly dimoR9WebhookHealth: DimoR9WebhookHealthService,
    private readonly config: ConfigService,
  ) {}

  async getDimoPollingObservation(): Promise<IntegrationSignalResult<DimoPollingObservation>> {
    const row = await this.prisma.dimoPollLog.findFirst({
      where: { status: DimoPollStatus.SUCCESS },
      orderBy: { startedAt: 'desc' },
      select: { startedAt: true },
    });
    return {
      ok: true,
      value: {
        observedAt: row?.startedAt ? row.startedAt.toISOString() : null,
      },
    };
  }

  async getDimoR9WebhookObservation(): Promise<IntegrationSignalResult<DimoR9WebhookObservation>> {
    const snapshot = await this.dimoR9WebhookHealth.getHealth({ forceRefresh: false });
    const nowMs = Date.now();
    const normalized = this.dimoR9WebhookHealth.applyFreshnessPolicy(snapshot, nowMs);
    return {
      ok: true,
      value: {
        checkedAt: normalized.checkedAt ?? null,
        overall: normalized.overall,
        isStale: normalized.isStale,
      },
    };
  }

  async getHighMobilityIngestionObservation(): Promise<
    IntegrationSignalResult<HighMobilityIngestionObservation>
  > {
    if (!isHmMasterDashboardSignalProducerEnabled()) {
      return integrationSignalBlockedExternal('HM dashboard signal gate closed (HM_ADMISSION)');
    }

    const configured = isHmIngestionConfigured(this.config);
    if (!configured) {
      return integrationSignalNotApplicable('High Mobility not configured');
    }

    const lastReceivedAt = await this.resolveLatestHmIngestionReceivedAt();
    return {
      ok: true,
      value: { lastReceivedAt, configured: true },
    };
  }

  private async resolveLatestHmIngestionReceivedAt(): Promise<string | null> {
    const [health, telemetry] = await Promise.all([
      this.prisma.hmLatestHealthState.findFirst({
        orderBy: { lastReceivedAt: 'desc' },
        select: { lastReceivedAt: true },
      }),
      this.prisma.hmLatestTelemetryState.findFirst({
        orderBy: { lastReceivedAt: 'desc' },
        select: { lastReceivedAt: true },
      }),
    ]);
    const candidates = [health?.lastReceivedAt, telemetry?.lastReceivedAt].filter(
      (value): value is Date => value instanceof Date,
    );
    if (candidates.length === 0) {
      return null;
    }
    const maxMs = Math.max(...candidates.map((d) => d.getTime()));
    return new Date(maxMs).toISOString();
  }
}