/**
 * HM-primary connectivity runtime assembly (NC-08.1 / HM-F-010).
 * No DIMO OBD episodes, no hardware plug/unplug inference.
 */
import { classifyTelemetryFreshness } from '../vehicle-state-interpreter';
import {
  buildFleetDataCoverage,
  resolveFleetDeviceClass,
  resolveFleetPowertrainClass,
  resolveFleetProviderClass,
} from '../fleet-data-coverage';
import { ProviderLinkState } from './domain/connectivity-domain.types';
import { ProviderLinkReasonCode } from './domain/provider-link-state.types';
import type { ProviderLinkStateResult } from './domain/provider-link-state.types';
import type { VehicleConnectivityRuntimeState } from './domain/connectivity-domain.types';
import {
  ConnectivityDeviceType,
  ConnectivitySourceType,
  VehicleConnectivityRuntimeStateBuilder,
} from './domain/vehicle-connectivity-runtime-state.builder';
import type { HmConnectivityContext } from './hm-connectivity-context.types';
import type {
  ConnectivityRuntimeAssemblyResult,
  ConnectivityRuntimeVehicleRow,
  OrgAuthorizationRow,
} from './vehicle-connectivity-runtime-batch.assembler';

function activeHmLink(
  vehicle: ConnectivityRuntimeVehicleRow,
): ConnectivityRuntimeVehicleRow['dataSourceLinks'][number] | null {
  return (
    vehicle.dataSourceLinks.find(
      (link) =>
        link.isActive &&
        (link.provider === 'HIGH_MOBILITY' || link.sourceType === 'HIGH_MOBILITY'),
    ) ?? null
  );
}

function activeDimoLink(vehicle: ConnectivityRuntimeVehicleRow): boolean {
  return vehicle.dataSourceLinks.some(
    (link) => link.isActive && link.provider === 'DIMO' && link.dimoVehicleId != null,
  );
}

export function shouldUseHmConnectivityRuntime(vehicle: ConnectivityRuntimeVehicleRow): boolean {
  if (activeDimoLink(vehicle)) return false;
  if (activeHmLink(vehicle) != null) return true;
  return vehicle.hmConnectivity != null;
}

function buildHmProviderLink(
  hm: HmConnectivityContext | undefined,
  link: ConnectivityRuntimeVehicleRow['dataSourceLinks'][number] | null,
  consents: ConnectivityRuntimeVehicleRow['providerConsents'],
): ProviderLinkStateResult {
  const reasonCodes: ProviderLinkReasonCode[] = [];
  const hmConsent = consents.find((c) => c.provider === 'HIGH_MOBILITY');

  if (hmConsent?.status === 'REVOKED' || hmConsent?.revokedAt != null) {
    reasonCodes.push(ProviderLinkReasonCode.PROVIDER_REVOKED);
    return {
      state: ProviderLinkState.REVOKED,
      hasProviderLink: link != null,
      reasonCodes,
      isHistoricalIdentityOnly: false,
      providerConnectionStatus: null,
    };
  }

  if (!link) {
    reasonCodes.push(ProviderLinkReasonCode.NO_ACTIVE_PROVIDER_LINK);
    return {
      state: ProviderLinkState.NO_LINK,
      hasProviderLink: false,
      reasonCodes,
      isHistoricalIdentityOnly: false,
      providerConnectionStatus: null,
    };
  }

  const clearance = hm?.clearanceStatus ?? 'DRAFT';
  if (clearance === 'CLEARANCE_PENDING' || clearance === 'DRAFT') {
    reasonCodes.push(ProviderLinkReasonCode.CONSENT_MISSING);
    return {
      state: ProviderLinkState.REAUTH_REQUIRED,
      hasProviderLink: true,
      reasonCodes,
      isHistoricalIdentityOnly: false,
      providerConnectionStatus: 'PENDING_CLEARANCE',
    };
  }

  if (clearance === 'REJECTED' || clearance === 'ERROR' || clearance === 'REVOKED') {
    reasonCodes.push(ProviderLinkReasonCode.PROVIDER_ERROR);
    return {
      state: ProviderLinkState.ERROR,
      hasProviderLink: true,
      reasonCodes,
      isHistoricalIdentityOnly: false,
      providerConnectionStatus: clearance,
    };
  }

  if (clearance !== 'APPROVED') {
    reasonCodes.push(ProviderLinkReasonCode.CONSENT_MISSING);
    return {
      state: ProviderLinkState.REAUTH_REQUIRED,
      hasProviderLink: true,
      reasonCodes,
      isHistoricalIdentityOnly: false,
      providerConnectionStatus: clearance,
    };
  }

  return {
    state: ProviderLinkState.ACTIVE,
    hasProviderLink: true,
    reasonCodes,
    isHistoricalIdentityOnly: false,
    providerConnectionStatus: 'APPROVED',
  };
}

export function assembleHmConnectivityRuntimeBundle(
  vehicle: ConnectivityRuntimeVehicleRow,
  _orgAuthorization: OrgAuthorizationRow | null,
  nowMs: number = Date.now(),
): ConnectivityRuntimeAssemblyResult {
  const hm = vehicle.hmConnectivity ?? undefined;
  const link = activeHmLink(vehicle);
  const providerLink = buildHmProviderLink(hm, link, vehicle.providerConsents);

  const observedDate = hm?.lastEventAt ?? hm?.lastReceivedAt ?? null;
  const observedAt = observedDate?.toISOString() ?? null;
  const receivedAt = hm?.lastReceivedAt?.toISOString() ?? null;
  const telemetryFreshness = classifyTelemetryFreshness(observedDate, nowMs);

  const hasProviderLink = providerLink.hasProviderLink;
  const deviceClass = resolveFleetDeviceClass({
    hardwareType: vehicle.hardwareType,
    hasAftermarketDevice: false,
    hasSyntheticDevice: false,
    hasProviderLink,
  });
  const dataCoverageResult = buildFleetDataCoverage({
    context: {
      provider: resolveFleetProviderClass(hasProviderLink, 'HIGH_MOBILITY'),
      deviceClass,
      powertrain: resolveFleetPowertrainClass(vehicle.fuelType),
      physicalObdCapable: false,
      hasProviderLink,
      hasTelemetrySnapshot: hm?.lastReceivedAt != null,
    },
    observation: {
      latitude: hm?.latitude,
      longitude: hm?.longitude,
      odometerKm: hm?.odometerKm,
      speedKmh: hm?.speedKmh,
      fuelLevelRelative: hm?.fuelLevelPercent,
      fuelLevelAbsolute: null,
      evSoc: null,
      obdDtcList: null,
      lastDtcPollAt: null,
      obdIsPluggedIn: null,
      jammingDetectedCount: 0,
      hasTelemetry: hm?.lastReceivedAt != null,
      rawSignals: null,
    },
    telemetryFreshness,
  });

  const runtime: VehicleConnectivityRuntimeState =
    VehicleConnectivityRuntimeStateBuilder.build({
      vehicleId: vehicle.id,
      organizationId: vehicle.organizationId,
      nowMs,
      provider: { link: providerLink },
      telemetry: {
        lastTelemetryAt: observedAt,
        lastProviderObservedAt: observedAt,
        lastReceivedAt: receivedAt,
      },
      binding: {
        deviceBindingId: link?.id ?? null,
        deviceType: ConnectivityDeviceType.OEM,
        sourceType: ConnectivitySourceType.HIGH_MOBILITY,
        physicalObdCapable: false,
        bindingChangedSinceEpisode: false,
        hasActiveProviderBinding: link != null,
      },
      episode: {
        activeEpisodeId: null,
        openUnpluggedEpisode: false,
        episodeBindingId: null,
        lastUnplugWebhookAt: null,
        lastExplicitPlugWebhookAt: null,
        lastTelemetryRecoveryAt: null,
      },
      snapshotPlug: {
        obdIsPluggedIn: null,
        observedAt,
        sameBindingAsEpisode: true,
      },
      webhook: {
        configured: false,
        processingFailed: false,
        recentEventIds: [],
      },
      dataCoverage: {
        signalCoveragePercent: dataCoverageResult.coveragePercent,
        hasTelemetrySnapshot: hm?.lastReceivedAt != null,
      },
      processingErrors: {
        integrationError: providerLink.state === ProviderLinkState.ERROR,
        webhookProcessingFailed: false,
      },
      providerPollEligible: null,
    });

  return {
    runtime,
    providerLink,
    bindingChangedSinceEpisode: false,
  };
}