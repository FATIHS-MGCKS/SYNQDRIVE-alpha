import { Injectable } from '@nestjs/common';
import { QueueMonitoringService } from '@modules/observability/queue-monitoring.service';
import { RuntimeStatusRegistry } from '@modules/observability/runtime-status.registry';
import {
  aggregateQueueAttentionFromRows,
  deriveWorkerRuntimeState,
  mapMonitoringAvailability,
  mapQueueRowToProcessingPresentation,
  masterDashboardProcessingThresholdPolicy,
} from './master-dashboard-processing-section.mapper';
import {
  MASTER_DASHBOARD_PROCESSING_SECTION_CONTRACT_VERSION,
  type MasterDashboardProcessingSectionPayloadV1,
} from './master-dashboard-processing-section.types';

@Injectable()
export class MasterDashboardProcessingSectionReader {
  constructor(private readonly queueMonitoring: QueueMonitoringService) {}

  async readProcessingSection(
    options: { evaluationNow?: Date } = {},
  ): Promise<MasterDashboardProcessingSectionPayloadV1> {
    const evaluatedAt = (options.evaluationNow ?? new Date()).toISOString();
    const snapshot = await this.queueMonitoring.getMonitoringSnapshot();
    const workersEnabled = RuntimeStatusRegistry.getWorkersEnabled();
    const monitoringAvailability = mapMonitoringAvailability(snapshot);
    const queues = snapshot.queues.map(mapQueueRowToProcessingPresentation);

    let criticalQueueCount = 0;
    let warningQueueCount = 0;
    let observedQueueCount = 0;
    let unavailableQueueCount = 0;
    for (const row of queues) {
      if (row.observation === 'unavailable') unavailableQueueCount += 1;
      else observedQueueCount += 1;
      if (row.status === 'critical') criticalQueueCount += 1;
      else if (row.status === 'warning') warningQueueCount += 1;
    }

    const workerState = deriveWorkerRuntimeState({ workersEnabled, snapshot });

    return {
      contractVersion: MASTER_DASHBOARD_PROCESSING_SECTION_CONTRACT_VERSION,
      asOf: evaluatedAt,
      monitoring: {
        availability: monitoringAvailability,
        observedAt: snapshot.observedAt,
        scope: snapshot.scope,
        reason: snapshot.reason,
      },
      thresholdPolicy: masterDashboardProcessingThresholdPolicy(),
      queues,
      workerRuntime: {
        workersEnabled,
        availability: workersEnabled ? 'observed' : 'workers_not_enabled',
        state: workerState,
        evaluatedAt,
      },
      summary: {
        observedQueueCount,
        criticalQueueCount,
        warningQueueCount,
        unavailableQueueCount,
        aggregateQueueAttention: aggregateQueueAttentionFromRows(queues, monitoringAvailability),
      },
    };
  }
}