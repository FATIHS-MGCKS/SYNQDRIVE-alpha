import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { capRawPayload } from '@shared/utils/json-payload.util';
import type { HmNormalizedTelemetryDto } from './dto/high-mobility.dto';
import {
  assertHmTelemetryPersistenceIdentityScope,
  buildHmTelemetryProvenance,
} from './high-mobility-p4a-telemetry-provenance.util';
import {
  buildHmTelemetryScalarPatch,
  isStaleHmTelemetryEvent,
  mergeHmTelemetryRawSignals,
} from './high-mobility-telemetry-current-state.logic';

export type HmTelemetryCurrentStateUpsertInput = {
  vin: string;
  hmVehicleId: string;
  organizationId: string;
  vehicleDataSourceLinkId: string;
  messageId: string;
  receivedAt: Date;
  normalized: HmNormalizedTelemetryDto;
  schemaVersion?: string | null;
};

export type HmTelemetryCurrentStateUpsertResult =
  | { applied: true; stale: false }
  | { applied: false; stale: true };

@Injectable()
export class HighMobilityTelemetryCurrentStateService {
  private readonly logger = new Logger(HighMobilityTelemetryCurrentStateService.name);

  constructor(private readonly prisma: PrismaService) {}

  async resolveActiveFullTelemetryLink(
    hmVehicleId: string,
    organizationId: string,
  ): Promise<{ id: string; vehicleId: string } | null> {
    const link = await this.prisma.vehicleDataSourceLink.findFirst({
      where: {
        sourceReferenceId: hmVehicleId,
        sourceType: 'HIGH_MOBILITY',
        sourceSubtype: 'HM_FULL_TELEMETRY',
        isActive: true,
        vehicle: { organizationId },
      },
      select: { id: true, vehicleId: true },
    });
    return link;
  }

  async upsertFromNormalized(input: HmTelemetryCurrentStateUpsertInput): Promise<HmTelemetryCurrentStateUpsertResult> {
    assertHmTelemetryPersistenceIdentityScope({
      vin: input.vin,
      authorizedVehicleDataSourceLinkId: input.vehicleDataSourceLinkId,
      tenantOrganizationId: input.organizationId,
    });

    const eventAt = new Date(input.normalized.messageTimestamp);
    if (Number.isNaN(eventAt.getTime())) {
      throw new Error('HM_TELEMETRY_CURRENT_STATE: invalid event timestamp');
    }

    buildHmTelemetryProvenance({
      schemaVersion: input.schemaVersion ?? null,
      eventTime: eventAt,
      ingestionTime: input.receivedAt,
      appContainerType: 'HM_TELEMETRY_APP',
      authorizedLinkId: input.vehicleDataSourceLinkId,
    });

    const existing = await this.prisma.hmLatestTelemetryState.findUnique({
      where: { uq_hm_latest_telemetry_vin_app: { vin: input.vin, appContainerType: 'HM_TELEMETRY_APP' } },
    });

    if (isStaleHmTelemetryEvent(eventAt, existing?.lastEventAt)) {
      this.logger.debug(
        `[HM Telemetry-APP] Stale event for VIN ${input.vin} — skipping current-state upsert (${eventAt.toISOString()})`,
      );
      return { applied: false, stale: true };
    }

    const prevRaw = (existing?.rawSignalsJson as Record<string, unknown> | null) ?? {};
    const mergedRaw = capRawPayload(
      mergeHmTelemetryRawSignals(prevRaw, input.normalized.rawSignals ?? {}) as Record<string, unknown>,
    );

    const existingScalars = existing
      ? {
          latitude: existing.latitude ?? undefined,
          longitude: existing.longitude ?? undefined,
          speedKmh: existing.speedKmh ?? undefined,
          ignitionOn: existing.ignitionOn ?? undefined,
          odometerKm: existing.odometerKm ?? undefined,
          fuelLevelPercent: existing.fuelLevelPercent ?? undefined,
          batteryVoltage: existing.batteryVoltage ?? undefined,
        }
      : undefined;
    const scalarPatch = buildHmTelemetryScalarPatch(input.normalized, existingScalars);

    const data = {
      hmVehicleId: input.hmVehicleId,
      organizationId: input.organizationId,
      vehicleDataSourceLinkId: input.vehicleDataSourceLinkId,
      telemetryProvider: 'HIGH_MOBILITY',
      telemetrySchemaVersion: input.schemaVersion ?? undefined,
      lastEventAt: eventAt,
      lastMessageId: input.messageId,
      lastReceivedAt: input.receivedAt,
      latitude: scalarPatch.latitude,
      longitude: scalarPatch.longitude,
      speedKmh: scalarPatch.speedKmh,
      ignitionOn: scalarPatch.ignitionOn,
      odometerKm: scalarPatch.odometerKm,
      fuelLevelPercent: scalarPatch.fuelLevelPercent,
      batteryVoltage: scalarPatch.batteryVoltage,
      rawSignalsJson: mergedRaw as Prisma.InputJsonValue,
    };

    await this.prisma.hmLatestTelemetryState.upsert({
      where: { uq_hm_latest_telemetry_vin_app: { vin: input.vin, appContainerType: 'HM_TELEMETRY_APP' } },
      create: { vin: input.vin, appContainerType: 'HM_TELEMETRY_APP', ...data },
      update: data,
    });

    return { applied: true, stale: false };
  }
}