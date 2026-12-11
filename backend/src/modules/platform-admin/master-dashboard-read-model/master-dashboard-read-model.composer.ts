import { Injectable } from '@nestjs/common';
import { createMasterDashboardCorrelationId } from '../../../synq/master-dashboard/p2b4-consumer-safe-error';
import {
  MASTER_DASHBOARD_V2_READ_MODEL_CONTRACT_VERSION,
  type MasterDashboardV2ReadModelEnvelope,
} from './master-dashboard-read-model.types';
import { MasterDashboardConnectivitySectionReader } from './readers/master-dashboard-connectivity-section.reader';

/**
 * Single composition entry for Master Dashboard V2 read-model sections.
 * Legacy operational JSON remains on PlatformDashboardService until P3-PR7.
 */
@Injectable()
export class MasterDashboardReadModelComposer {
  constructor(
    private readonly connectivitySectionReader: MasterDashboardConnectivitySectionReader,
  ) {}

  composeScaffoldEnvelope(
    options: { correlationId?: string; now?: Date } = {},
  ): MasterDashboardV2ReadModelEnvelope {
    const generatedAt = (options.now ?? new Date()).toISOString();
    return {
      contractVersion: MASTER_DASHBOARD_V2_READ_MODEL_CONTRACT_VERSION,
      generatedAt,
      correlationId: options.correlationId ?? createMasterDashboardCorrelationId(),
      sections: {
        operational: {
          availability: 'NOT_IMPLEMENTED',
          payload: null,
          cacheGeneration: 0,
        },
      },
      observations: {
        clientMustNotTreatGeneratedAtAsSourceObservation: true,
        compositionVerifiedAt: generatedAt,
      },
      moduleErrors: {},
    };
  }

  async composeEnvelope(
    options: { correlationId?: string; now?: Date } = {},
  ): Promise<MasterDashboardV2ReadModelEnvelope> {
    const now = options.now ?? new Date();
    const generatedAt = now.toISOString();
    const correlationId = options.correlationId ?? createMasterDashboardCorrelationId();
    const moduleErrors: Record<string, string> = {};

    let technicalPayload: MasterDashboardV2ReadModelEnvelope['sections']['technical'] = {
      availability: 'UNAVAILABLE',
      payload: null,
      cacheGeneration: 0,
    };

    try {
      const payload = await this.connectivitySectionReader.readTechnicalConnectivitySection({
        evaluationNow: now,
      });
      technicalPayload = {
        availability: 'READY',
        payload: payload as unknown as Record<string, unknown>,
        cacheGeneration: 0,
      };
    } catch (err: unknown) {
      moduleErrors.connectivityReaders = (err as Error).message ?? 'connectivity_read_failed';
      technicalPayload = {
        availability: 'UNAVAILABLE',
        payload: null,
        cacheGeneration: 0,
      };
    }

    return {
      contractVersion: MASTER_DASHBOARD_V2_READ_MODEL_CONTRACT_VERSION,
      generatedAt,
      correlationId,
      sections: {
        operational: {
          availability: 'NOT_IMPLEMENTED',
          payload: null,
          cacheGeneration: 0,
        },
        technical: technicalPayload,
      },
      observations: {
        clientMustNotTreatGeneratedAtAsSourceObservation: true,
        compositionVerifiedAt: generatedAt,
      },
      moduleErrors,
    };
  }
}