import { Injectable } from '@nestjs/common';
import { createMasterDashboardCorrelationId } from '../../../synq/master-dashboard/p2b4-consumer-safe-error';
import {
  MASTER_DASHBOARD_V2_READ_MODEL_CONTRACT_VERSION,
  type MasterDashboardV2ReadModelEnvelope,
} from './master-dashboard-read-model.types';

/**
 * Single composition entry for Master Dashboard V2 read-model sections (P3-PR1 scaffold).
 * Section readers attach in later PRs; legacy operational JSON remains on PlatformDashboardService until P3-PR7.
 */
@Injectable()
export class MasterDashboardReadModelComposer {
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
}