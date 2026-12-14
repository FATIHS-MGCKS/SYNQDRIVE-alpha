import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HealthService } from '@modules/health/health.service';
import { QueueMonitoringService } from '@modules/observability/queue-monitoring.service';
import { DimoAuthService } from '../../../dimo/dimo-auth.service';
import type { MasterDashboardTechnicalSectionPayloadV1 } from './master-dashboard-operational-signal.types';
import {
  mapDimoPollingSignal,
  mapDimoR9WebhookSignal,
  mapDimoTokenSignal,
  mapHighMobilityIngestionSignal,
  mapQueueSignal,
  mapReadinessSignals,
} from './master-dashboard-signal.mapper';
import {
  MASTER_DASHBOARD_INTEGRATION_SIGNAL_PORT,
  type MasterDashboardIntegrationSignalPort,
} from '../ports/integration-signal.port';

@Injectable()
export class MasterDashboardConnectivitySectionReader {
  constructor(
    private readonly healthService: HealthService,
    private readonly queueMonitoring: QueueMonitoringService,
    private readonly dimoAuth: DimoAuthService,
    private readonly config: ConfigService,
    @Inject(MASTER_DASHBOARD_INTEGRATION_SIGNAL_PORT)
    private readonly integrationSignals: MasterDashboardIntegrationSignalPort,
  ) {}

  async readTechnicalConnectivitySection(
    options: { evaluationNow?: Date } = {},
  ): Promise<MasterDashboardTechnicalSectionPayloadV1> {
    const evaluationNowMs = (options.evaluationNow ?? new Date()).getTime();
    const [readiness, queueSnapshot, dimoPollingResult, dimoR9Result, hmIngestionResult] =
      await Promise.all([
        this.healthService.checkReadiness(),
        this.queueMonitoring.getMonitoringSnapshot(),
        this.integrationSignals.getDimoPollingObservation(),
        this.integrationSignals.getDimoR9WebhookObservation(),
        this.integrationSignals.getHighMobilityIngestionObservation(),
      ]);
    const tokenSnapshot = this.dimoAuth.getHealthSnapshot();
    const dimoConfigured = Boolean(
      this.config.get<string>('dimo.clientId') && this.config.get<string>('dimo.privateKey'),
    );

    const signals = [
      ...mapReadinessSignals({ readiness, evaluationNowMs }),
      mapQueueSignal({ snapshot: queueSnapshot, evaluationNowMs }),
      mapDimoTokenSignal({
        snapshot: tokenSnapshot,
        dimoConfigured,
        evaluationNowMs,
      }),
      mapDimoPollingSignal({ result: dimoPollingResult, dimoConfigured, evaluationNowMs }),
      mapDimoR9WebhookSignal({ result: dimoR9Result, dimoConfigured, evaluationNowMs }),
      mapHighMobilityIngestionSignal({ result: hmIngestionResult, evaluationNowMs }),
    ];

    return {
      contractVersion: '1.0.0',
      signals,
    };
  }
}