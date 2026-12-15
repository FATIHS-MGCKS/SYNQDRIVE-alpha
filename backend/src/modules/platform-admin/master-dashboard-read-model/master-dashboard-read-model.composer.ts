import { Injectable, Optional } from '@nestjs/common';
import { createMasterDashboardCorrelationId } from '../../../synq/master-dashboard/p2b4-consumer-safe-error';
import type {
  MasterDashboardCacheIdentity,
  MasterDashboardCacheParamInput,
} from './cache';
import { MasterDashboardReadModelCacheService } from './cache';
import {
  MASTER_DASHBOARD_V2_READ_MODEL_CONTRACT_VERSION,
  type MasterDashboardV2ReadModelEnvelope,
  type MasterDashboardV2SectionSlot,
} from './master-dashboard-read-model.types';
import { MasterDashboardExecutiveKpiReader } from './executive/master-dashboard-executive-kpi.reader';
import { MasterDashboardFinancialSectionReader } from './financial/master-dashboard-financial-section.reader';
import { MasterDashboardFleetSectionReader } from './fleet/master-dashboard-fleet-section.reader';
import { MasterDashboardIdentitiesSectionReader } from './identities/master-dashboard-identities-section.reader';
import { MasterDashboardOrganizationsSectionReader } from './organizations/master-dashboard-organizations-section.reader';
import { MasterDashboardActionCenterSectionReader } from './action-center/master-dashboard-action-center-section.reader';
import { MasterDashboardProcessingSectionReader } from './processing/master-dashboard-processing-section.reader';
import { MasterDashboardResilienceSectionReader } from './resilience/master-dashboard-resilience-section.reader';
import { MasterDashboardConnectivitySectionReader } from './readers/master-dashboard-connectivity-section.reader';

export interface MasterDashboardComposeEnvelopeOptions {
  correlationId?: string;
  now?: Date;
  cache?: {
    identity: MasterDashboardCacheIdentity;
    params?: MasterDashboardCacheParamInput;
    bypass?: boolean;
  };
}

/**
 * Single composition entry for Master Dashboard V2 read-model sections.
 * Legacy operational JSON remains on `GET /admin/dashboard/operational`; V2 envelope HTTP is additive (P3-PR7).
 */
@Injectable()
export class MasterDashboardReadModelComposer {
  constructor(
    private readonly connectivitySectionReader: MasterDashboardConnectivitySectionReader,
    private readonly executiveKpiReader: MasterDashboardExecutiveKpiReader,
    private readonly organizationsSectionReader: MasterDashboardOrganizationsSectionReader,
    private readonly identitiesSectionReader: MasterDashboardIdentitiesSectionReader,
    private readonly fleetSectionReader: MasterDashboardFleetSectionReader,
    private readonly financialSectionReader: MasterDashboardFinancialSectionReader,
    private readonly actionCenterSectionReader: MasterDashboardActionCenterSectionReader,
    private readonly processingSectionReader: MasterDashboardProcessingSectionReader,
    private readonly resilienceSectionReader: MasterDashboardResilienceSectionReader,
    @Optional() private readonly sectionCache?: MasterDashboardReadModelCacheService,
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
    options: MasterDashboardComposeEnvelopeOptions = {},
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

    const cacheCtx = options.cache;
    const mayUseCache =
      cacheCtx && !cacheCtx.bypass && this.sectionCache && cacheCtx.identity;

    if (mayUseCache) {
      try {
        const cached = await this.sectionCache!.readSectionSlot(
          'technical',
          cacheCtx!.identity,
          cacheCtx!.params,
        );
        if (cached) {
          technicalPayload = cached as MasterDashboardV2SectionSlot;
        }
      } catch {
        /* fail-open to live readers */
      }
    }

    if (technicalPayload.availability !== 'READY') {
      try {
        const payload = await this.connectivitySectionReader.readTechnicalConnectivitySection({
          evaluationNow: now,
        });
        technicalPayload = {
          availability: 'READY',
          payload: payload as unknown as Record<string, unknown>,
          cacheGeneration: 0,
        };
        if (mayUseCache) {
          try {
            await this.sectionCache!.writeSectionSlot(
              'technical',
              cacheCtx!.identity,
              technicalPayload,
              cacheCtx!.params,
            );
          } catch {
            /* cache write is best-effort */
          }
        }
      } catch (err: unknown) {
        moduleErrors.connectivityReaders = (err as Error).message ?? 'connectivity_read_failed';
        technicalPayload = {
          availability: 'UNAVAILABLE',
          payload: null,
          cacheGeneration: 0,
        };
      }
    }

    let executivePayload: MasterDashboardV2ReadModelEnvelope['sections']['executive'] = {
      availability: 'UNAVAILABLE',
      payload: null,
      cacheGeneration: 0,
    };

    if (mayUseCache) {
      try {
        const cachedExecutive = await this.sectionCache!.readSectionSlot(
          'executive',
          cacheCtx!.identity,
          cacheCtx!.params,
        );
        if (cachedExecutive) {
          executivePayload = cachedExecutive as MasterDashboardV2SectionSlot;
        }
      } catch {
        /* fail-open to live readers */
      }
    }

    if (executivePayload.availability !== 'READY') {
      try {
        const payload = await this.executiveKpiReader.readExecutiveSection();
        executivePayload = {
          availability: 'READY',
          payload: payload as unknown as Record<string, unknown>,
          cacheGeneration: 0,
        };
        if (mayUseCache) {
          try {
            await this.sectionCache!.writeSectionSlot(
              'executive',
              cacheCtx!.identity,
              executivePayload,
              cacheCtx!.params,
            );
          } catch {
            /* cache write is best-effort */
          }
        }
      } catch (err: unknown) {
        moduleErrors.executiveKpis = (err as Error).message ?? 'executive_kpi_read_failed';
        executivePayload = {
          availability: 'UNAVAILABLE',
          payload: null,
          cacheGeneration: 0,
        };
      }
    }

    let organizationsPayload: MasterDashboardV2ReadModelEnvelope['sections']['organizations'] = {
      availability: 'UNAVAILABLE',
      payload: null,
      cacheGeneration: 0,
    };

    if (mayUseCache) {
      try {
        const cachedOrganizations = await this.sectionCache!.readSectionSlot(
          'organizations',
          cacheCtx!.identity,
          cacheCtx!.params,
        );
        if (cachedOrganizations) {
          organizationsPayload = cachedOrganizations as MasterDashboardV2SectionSlot;
        }
      } catch {
        /* fail-open to live readers */
      }
    }

    if (organizationsPayload.availability !== 'READY') {
      try {
        const payload = await this.organizationsSectionReader.readOrganizationsSection();
        organizationsPayload = {
          availability: 'READY',
          payload: payload as unknown as Record<string, unknown>,
          cacheGeneration: 0,
        };
        if (mayUseCache) {
          try {
            await this.sectionCache!.writeSectionSlot(
              'organizations',
              cacheCtx!.identity,
              organizationsPayload,
              cacheCtx!.params,
            );
          } catch {
            /* cache write is best-effort */
          }
        }
      } catch (err: unknown) {
        moduleErrors.organizationsSection =
          (err as Error).message ?? 'organizations_section_read_failed';
        organizationsPayload = {
          availability: 'UNAVAILABLE',
          payload: null,
          cacheGeneration: 0,
        };
      }
    }

    let identitiesPayload: MasterDashboardV2ReadModelEnvelope['sections']['identities'] = {
      availability: 'UNAVAILABLE',
      payload: null,
      cacheGeneration: 0,
    };

    if (mayUseCache) {
      try {
        const cachedIdentities = await this.sectionCache!.readSectionSlot(
          'identities',
          cacheCtx!.identity,
          cacheCtx!.params,
        );
        if (cachedIdentities) {
          identitiesPayload = cachedIdentities as MasterDashboardV2SectionSlot;
        }
      } catch {
        /* fail-open to live readers */
      }
    }

    if (identitiesPayload.availability !== 'READY') {
      try {
        const payload = await this.identitiesSectionReader.readIdentitiesSection();
        identitiesPayload = {
          availability: 'READY',
          payload: payload as unknown as Record<string, unknown>,
          cacheGeneration: 0,
        };
        if (mayUseCache) {
          try {
            await this.sectionCache!.writeSectionSlot(
              'identities',
              cacheCtx!.identity,
              identitiesPayload,
              cacheCtx!.params,
            );
          } catch {
            /* cache write is best-effort */
          }
        }
      } catch (err: unknown) {
        moduleErrors.identitiesSection =
          (err as Error).message ?? 'identities_section_read_failed';
        identitiesPayload = {
          availability: 'UNAVAILABLE',
          payload: null,
          cacheGeneration: 0,
        };
      }
    }

    let fleetPayload: MasterDashboardV2ReadModelEnvelope['sections']['fleet'] = {
      availability: 'UNAVAILABLE',
      payload: null,
      cacheGeneration: 0,
    };

    if (mayUseCache) {
      try {
        const cachedFleet = await this.sectionCache!.readSectionSlot(
          'fleet',
          cacheCtx!.identity,
          cacheCtx!.params,
        );
        if (cachedFleet) {
          fleetPayload = cachedFleet as MasterDashboardV2SectionSlot;
        }
      } catch {
        /* fail-open to live readers */
      }
    }

    if (fleetPayload.availability !== 'READY') {
      try {
        const payload = await this.fleetSectionReader.readFleetSection({
          evaluationNow: now,
        });
        fleetPayload = {
          availability: 'READY',
          payload: payload as unknown as Record<string, unknown>,
          cacheGeneration: 0,
        };
        if (mayUseCache) {
          try {
            await this.sectionCache!.writeSectionSlot(
              'fleet',
              cacheCtx!.identity,
              fleetPayload,
              cacheCtx!.params,
            );
          } catch {
            /* cache write is best-effort */
          }
        }
      } catch (err: unknown) {
        moduleErrors.fleetSection = (err as Error).message ?? 'fleet_section_read_failed';
        fleetPayload = {
          availability: 'UNAVAILABLE',
          payload: null,
          cacheGeneration: 0,
        };
      }
    }

    let billingSnapshotPayload: MasterDashboardV2ReadModelEnvelope['sections']['billing_snapshot'] = {
      availability: 'UNAVAILABLE',
      payload: null,
      cacheGeneration: 0,
    };

    if (mayUseCache) {
      try {
        const cachedBilling = await this.sectionCache!.readSectionSlot(
          'billing_snapshot',
          cacheCtx!.identity,
          cacheCtx!.params,
        );
        if (cachedBilling) {
          billingSnapshotPayload = cachedBilling as MasterDashboardV2SectionSlot;
        }
      } catch {
        /* fail-open to live readers */
      }
    }

    if (billingSnapshotPayload.availability !== 'READY' && billingSnapshotPayload.availability !== 'BLOCKED_EXTERNAL') {
      try {
        const financialRead = await this.financialSectionReader.readBillingSnapshotSection({
          evaluationNow: now,
        });
        billingSnapshotPayload = {
          availability: financialRead.availability,
          payload: financialRead.payload as unknown as Record<string, unknown> | null,
          cacheGeneration: 0,
        };
        if (mayUseCache && financialRead.availability === 'READY' && financialRead.payload) {
          try {
            await this.sectionCache!.writeSectionSlot(
              'billing_snapshot',
              cacheCtx!.identity,
              billingSnapshotPayload,
              cacheCtx!.params,
            );
          } catch {
            /* cache write is best-effort */
          }
        }
      } catch (err: unknown) {
        moduleErrors.billingSnapshotSection =
          (err as Error).message ?? 'billing_snapshot_section_read_failed';
        billingSnapshotPayload = {
          availability: 'UNAVAILABLE',
          payload: null,
          cacheGeneration: 0,
        };
      }
    }

    let processingPayload: MasterDashboardV2ReadModelEnvelope['sections']['processing'] = {
      availability: 'UNAVAILABLE',
      payload: null,
      cacheGeneration: 0,
    };

    if (mayUseCache) {
      try {
        const cachedProcessing = await this.sectionCache!.readSectionSlot(
          'processing',
          cacheCtx!.identity,
          cacheCtx!.params,
        );
        if (cachedProcessing) {
          processingPayload = cachedProcessing as MasterDashboardV2SectionSlot;
        }
      } catch {
        /* fail-open to live readers */
      }
    }

    if (processingPayload.availability !== 'READY') {
      try {
        const payload = await this.processingSectionReader.readProcessingSection({
          evaluationNow: now,
        });
        processingPayload = {
          availability: 'READY',
          payload: payload as unknown as Record<string, unknown>,
          cacheGeneration: 0,
        };
        if (mayUseCache) {
          try {
            await this.sectionCache!.writeSectionSlot(
              'processing',
              cacheCtx!.identity,
              processingPayload,
              cacheCtx!.params,
            );
          } catch {
            /* cache write is best-effort */
          }
        }
      } catch (err: unknown) {
        moduleErrors.processingSection = (err as Error).message ?? 'processing_section_read_failed';
        processingPayload = {
          availability: 'UNAVAILABLE',
          payload: null,
          cacheGeneration: 0,
        };
      }
    }

    let actionCenterPayload: MasterDashboardV2ReadModelEnvelope['sections']['action_center'] = {
      availability: 'UNAVAILABLE',
      payload: null,
      cacheGeneration: 0,
    };

    if (mayUseCache) {
      try {
        const cachedActionCenter = await this.sectionCache!.readSectionSlot(
          'action_center',
          cacheCtx!.identity,
          cacheCtx!.params,
        );
        if (cachedActionCenter) {
          actionCenterPayload = cachedActionCenter as MasterDashboardV2SectionSlot;
        }
      } catch {
        /* fail-open to live readers */
      }
    }

    if (actionCenterPayload.availability !== 'READY') {
      try {
        const payload = await this.actionCenterSectionReader.readActionCenterSection({
          evaluationNow: now,
        });
        actionCenterPayload = {
          availability: 'READY',
          payload: payload as unknown as Record<string, unknown>,
          cacheGeneration: 0,
        };
        if (mayUseCache) {
          try {
            await this.sectionCache!.writeSectionSlot(
              'action_center',
              cacheCtx!.identity,
              actionCenterPayload,
              cacheCtx!.params,
            );
          } catch {
            /* cache write is best-effort */
          }
        }
      } catch (err: unknown) {
        moduleErrors.actionCenterSection =
          (err as Error).message ?? 'action_center_section_read_failed';
        actionCenterPayload = {
          availability: 'UNAVAILABLE',
          payload: null,
          cacheGeneration: 0,
        };
      }
    }

    let resiliencePayload: MasterDashboardV2ReadModelEnvelope['sections']['resilience'] = {
      availability: 'UNAVAILABLE',
      payload: null,
      cacheGeneration: 0,
    };

    if (mayUseCache) {
      try {
        const cachedResilience = await this.sectionCache!.readSectionSlot(
          'resilience',
          cacheCtx!.identity,
          cacheCtx!.params,
        );
        if (cachedResilience) {
          resiliencePayload = cachedResilience as MasterDashboardV2SectionSlot;
        }
      } catch {
        /* fail-open to live readers */
      }
    }

    if (resiliencePayload.availability !== 'READY') {
      try {
        const payload = await this.resilienceSectionReader.readResilienceSection({
          evaluationNow: now,
        });
        resiliencePayload = {
          availability: 'READY',
          payload: payload as unknown as Record<string, unknown>,
          cacheGeneration: 0,
        };
        if (mayUseCache) {
          try {
            await this.sectionCache!.writeSectionSlot(
              'resilience',
              cacheCtx!.identity,
              resiliencePayload,
              cacheCtx!.params,
            );
          } catch {
            /* cache write is best-effort */
          }
        }
      } catch (err: unknown) {
        moduleErrors.resilienceSection = (err as Error).message ?? 'resilience_section_read_failed';
        resiliencePayload = {
          availability: 'UNAVAILABLE',
          payload: null,
          cacheGeneration: 0,
        };
      }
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
        executive: executivePayload,
        organizations: organizationsPayload,
        identities: identitiesPayload,
        fleet: fleetPayload,
        billing_snapshot: billingSnapshotPayload,
        action_center: actionCenterPayload,
        processing: processingPayload,
        resilience: resiliencePayload,
      },
      observations: {
        clientMustNotTreatGeneratedAtAsSourceObservation: true,
        compositionVerifiedAt: generatedAt,
      },
      moduleErrors,
    };
  }
}