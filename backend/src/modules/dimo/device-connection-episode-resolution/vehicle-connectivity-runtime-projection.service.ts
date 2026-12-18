/**
 * Projects canonical connectivity runtime state after episode resolution.
 * Pure assembly over existing builder — no persistence table yet.
 */
import { Injectable, Logger, Optional } from '@nestjs/common';
import {
  DataAuthorizationSourceType,
  type Prisma,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import type { VehicleConnectivityRuntimeState } from '../../vehicles/connectivity/domain/connectivity-domain.types';
import type { ProviderLinkStateResult } from '../../vehicles/connectivity/domain/provider-link-state.types';
import {
  assembleVehicleConnectivityRuntimeBundle,
  assembleVehicleConnectivityRuntimeStates,
  type ConnectivityRuntimeVehicleRow,
} from '../../vehicles/connectivity/vehicle-connectivity-runtime-batch.assembler';
import { loadHmConnectivityContextByVehicleId } from '../../vehicles/connectivity/hm-connectivity-context.loader';
import { ConnectivityAlertService } from '../connectivity-alert/connectivity-alert.service';
import {
  ConnectivityDiagnosticTransitionTracker,
  observationAgeBucket,
} from '../connectivity/connectivity-diagnostic-transition.tracker';
import { ConnectivityObservabilityService } from '../connectivity/connectivity-observability.service';
import { DeviceConnectionWebhookConfigurationService } from '../device-connection-webhook-configuration/device-connection-webhook-configuration.service';
import { WebhookConfigurationStateEnum } from '../device-connection-webhook-configuration/device-connection-webhook-configuration.types';

const CONNECTIVITY_RUNTIME_VEHICLE_SELECT = {
  id: true,
  organizationId: true,
  hardwareType: true,
  fuelType: true,
  // Provider-poll eligibility evidence: the snapshot scheduler only enqueues
  // AVAILABLE/RENTED vehicles, so status is needed to tell "provider down"
  // apart from "never scheduled".
  status: true,
  registryLifecycle: true,
  make: true,
  model: true,
  licensePlate: true,
  vin: true,
  dimoVehicleId: true,
  dimoVehicle: { select: { connectionStatus: true, tokenId: true, lastSignal: true } },
  latestState: {
    select: {
      lastSeenAt: true,
      providerFetchedAt: true,
      sourceTimestamp: true,
      providerSource: true,
      providerBindingId: true,
      rawPayloadJson: true,
      latitude: true,
      longitude: true,
      speedKmh: true,
      odometerKm: true,
      fuelLevelRelative: true,
      fuelLevelAbsolute: true,
      evSoc: true,
      obdDtcList: true,
      lastDtcPollAt: true,
    },
  },
  dataSourceLinks: {
    where: {
      OR: [
        { provider: 'DIMO' },
        { provider: 'HIGH_MOBILITY' },
        { sourceType: 'HIGH_MOBILITY' },
      ],
    },
    orderBy: { activatedAt: 'desc' as const },
    select: {
      id: true,
      sourceType: true,
      sourceSubtype: true,
      isActive: true,
      provider: true,
      dimoVehicleId: true,
    },
  },
  providerConsents: {
    where: {
      OR: [{ provider: 'DIMO' }, { provider: 'HIGH_MOBILITY' }],
    },
    orderBy: { grantedAt: 'desc' as const },
    select: {
      organizationId: true,
      provider: true,
      status: true,
      grantedAt: true,
      expiresAt: true,
      revokedAt: true,
    },
  },
  deviceConnectionEpisodes: {
    orderBy: { openedAt: 'desc' as const },
    take: 2,
    select: {
      id: true,
      deviceBindingId: true,
      openedAt: true,
      status: true,
      resolutionMethod: true,
      resolutionEvidenceAt: true,
      resolvedAt: true,
    },
  },
} satisfies Prisma.VehicleSelect;

@Injectable()
export class VehicleConnectivityRuntimeProjectionService {
  private readonly logger = new Logger(VehicleConnectivityRuntimeProjectionService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly connectivityAlerts?: ConnectivityAlertService,
    @Optional() private readonly observability?: ConnectivityObservabilityService,
    @Optional()
    private readonly webhookConfiguration?: DeviceConnectionWebhookConfigurationService,
    @Optional()
    private readonly diagnosticTransitions?: ConnectivityDiagnosticTransitionTracker,
  ) {}

  async projectForVehicle(
    organizationId: string,
    vehicleId: string,
  ): Promise<VehicleConnectivityRuntimeState> {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id: vehicleId, organizationId },
      select: CONNECTIVITY_RUNTIME_VEHICLE_SELECT,
    });

    if (!vehicle) {
      throw new Error(`Vehicle ${vehicleId} not found for connectivity projection`);
    }

    const orgAuthorization = await this.loadOrgAuthorization(organizationId);
    const hmByVehicle = await loadHmConnectivityContextByVehicleId(this.prisma, [
      vehicle.id,
    ]);
    const row: ConnectivityRuntimeVehicleRow = {
      ...(vehicle as ConnectivityRuntimeVehicleRow),
      hmConnectivity: hmByVehicle.get(vehicle.id) ?? null,
    };
    const bundle = assembleVehicleConnectivityRuntimeBundle(row, orgAuthorization);

    const runtime = await this.applyWebhookConfigurationEvidence(
      bundle.runtime,
      organizationId,
      vehicle,
    );

    await this.syncConnectivityAlerts({
      vehicle,
      providerLink: bundle.providerLink,
      canonicalTelemetryFreshness: runtime.telemetryState,
      dataCoverageState: runtime.dataCoverageState,
      bindingChangedSinceEpisode: bundle.bindingChangedSinceEpisode,
    });

    this.observability?.log('runtime_state_calculated', {
      overallState: runtime.overallState,
      telemetryState: runtime.telemetryState,
      providerLinkState: runtime.providerLinkState,
      physicalDeviceState: runtime.physicalDeviceState,
      coverageState: runtime.dataCoverageState,
      coverageRatio: runtime.evidence.signalCoveragePercent ?? undefined,
    });

    this.recordDiagnosticTransition(
      runtime,
      vehicle.latestState?.providerSource ?? null,
    );

    return runtime;
  }

  async projectForVehicles(
    organizationId: string,
    vehicleIds: string[],
  ): Promise<Map<string, VehicleConnectivityRuntimeState>> {
    if (vehicleIds.length === 0) return new Map();

    const [vehicles, orgAuthorization] = await Promise.all([
      this.prisma.vehicle.findMany({
        where: { organizationId, id: { in: vehicleIds } },
        select: CONNECTIVITY_RUNTIME_VEHICLE_SELECT,
      }),
      this.loadOrgAuthorization(organizationId),
    ]);

    const hmByVehicle = await loadHmConnectivityContextByVehicleId(
      this.prisma,
      vehicles.map((v) => v.id),
    );
    const enriched: ConnectivityRuntimeVehicleRow[] = vehicles.map((vehicle) => ({
      ...(vehicle as ConnectivityRuntimeVehicleRow),
      hmConnectivity: hmByVehicle.get(vehicle.id) ?? null,
    }));
    const runtimes = assembleVehicleConnectivityRuntimeStates(
      enriched,
      orgAuthorization,
    );

    for (const vehicle of vehicles) {
      const runtime = runtimes.get(vehicle.id);
      if (!runtime) continue;
      this.recordDiagnosticTransition(
        runtime,
        vehicle.latestState?.providerSource ?? null,
      );
    }

    return runtimes;
  }

  /**
   * Emit observability for the provider-reachable / observation-stale gap.
   *
   * Deduped to state transitions, and only for the stale dimension — entering it
   * or leaving it. All other diagnostic churn stays silent.
   *
   * This runs only where a consumer already projects runtime state, so it is
   * demand-driven best-effort visibility rather than a continuous monitor. See
   * {@link ConnectivityDiagnosticTransitionTracker} for the full caveats.
   */
  private recordDiagnosticTransition(
    runtime: VehicleConnectivityRuntimeState,
    providerSource: string | null,
  ): void {
    if (!this.diagnosticTransitions || !this.observability) return;

    const { diagnostic } = runtime;
    const transition = this.diagnosticTransitions.observe(
      runtime.vehicleId,
      diagnostic.state,
    );
    if (!transition) return;

    const entersStale = transition.current === 'PROVIDER_REACHABLE_DATA_STALE';
    const leavesStale = transition.previous === 'PROVIDER_REACHABLE_DATA_STALE';
    if (!entersStale && !leavesStale) return;

    const ctx = {
      provider: providerSource ?? 'unknown',
      telemetryState: runtime.telemetryState,
      diagnosticState: transition.current,
      previousDiagnosticState: transition.previous ?? undefined,
      observationAgeBucket: observationAgeBucket(diagnostic.observationAgeMs),
    };

    // Only a genuine return to fresh observation is good news. Leaving the
    // stale state for UNREACHABLE / AUTH_OR_BINDING_ERROR / UNKNOWN still needs
    // attention, so it stays at warn level.
    const recovered = transition.current === 'PROVIDER_REACHABLE_DATA_FRESH';
    if (recovered) {
      this.observability.log('diagnostic_state_transition', ctx);
    } else {
      this.observability.logWarn('diagnostic_state_transition', ctx);
    }
  }

  private async applyWebhookConfigurationEvidence(
    runtime: VehicleConnectivityRuntimeState,
    organizationId: string,
    vehicle: {
      id: string;
      hardwareType: string | null;
      dimoVehicleId: string | null;
      dimoVehicle: { tokenId: number | null } | null;
    },
  ): Promise<VehicleConnectivityRuntimeState> {
    if (!this.webhookConfiguration) return runtime;

    const webhookConfig = await this.webhookConfiguration.getForVehicle({
      organizationId,
      vehicleId: vehicle.id,
      hardwareType: vehicle.hardwareType,
      dimoLinked: vehicle.dimoVehicleId != null,
      tokenId: vehicle.dimoVehicle?.tokenId ?? null,
    });

    const configured =
      webhookConfig.unplugTriggerState.state === WebhookConfigurationStateEnum.CONFIGURED;

    return {
      ...runtime,
      evidence: {
        ...runtime.evidence,
        webhookConfigured: configured,
      },
    };
  }

  private async loadOrgAuthorization(organizationId: string) {
    return this.prisma.orgDataAuthorization.findFirst({
      where: {
        organizationId,
        sourceType: DataAuthorizationSourceType.DIMO,
        status: 'ACTIVE',
      },
      orderBy: { grantedAt: 'desc' },
      select: {
        status: true,
        expiresAt: true,
        revokedAt: true,
      },
    });
  }

  private async syncConnectivityAlerts(input: {
    vehicle: {
      id: string;
      organizationId: string;
      make: string;
      model: string;
      licensePlate: string | null;
    };
    providerLink: ProviderLinkStateResult;
    canonicalTelemetryFreshness: string;
    dataCoverageState: string;
    bindingChangedSinceEpisode: boolean;
  }): Promise<void> {
    if (!this.connectivityAlerts) return;

    const label =
      [input.vehicle.make, input.vehicle.model].filter(Boolean).join(' ').trim() ||
      input.vehicle.id;

    await this.connectivityAlerts.syncRuntimeAlerts({
      organizationId: input.vehicle.organizationId,
      vehicleId: input.vehicle.id,
      provider: 'DIMO',
      label,
      licensePlate: input.vehicle.licensePlate,
      telemetryFreshness: input.canonicalTelemetryFreshness as
        | 'live'
        | 'standby'
        | 'signal_delayed'
        | 'offline'
        | 'no_signal',
      providerLinkState: input.providerLink.state,
      hasProviderLink: input.providerLink.hasProviderLink,
      coverageState: input.dataCoverageState as
        | 'GOOD'
        | 'PARTIAL'
        | 'INSUFFICIENT'
        | 'UNKNOWN'
        | 'NOT_APPLICABLE',
      webhookProcessingFailed: input.providerLink.state === 'ERROR',
      bindingChanged: input.bindingChangedSinceEpisode,
      connectivityStateUnknown: input.providerLink.state === 'UNKNOWN',
      observedAt: new Date(),
    });
  }
}
