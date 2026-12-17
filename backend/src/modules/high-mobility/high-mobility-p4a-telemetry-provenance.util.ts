import type { HmTelemetryProvenance } from './dto/high-mobility.dto';

export type HmTelemetryAppContainer = 'HM_TELEMETRY_APP' | 'HM_HEALTH_APP';

export function buildHmTelemetryProvenance(input: {
  schemaVersion: string | null;
  eventTime: Date;
  ingestionTime: Date;
  appContainerType: HmTelemetryAppContainer;
  authorizedLinkId: string | null;
}): HmTelemetryProvenance {
  return {
    provider: 'HIGH_MOBILITY',
    appContainerType: input.appContainerType,
    schemaVersion: input.schemaVersion,
    eventTimeIso: input.eventTime.toISOString(),
    ingestionTimeIso: input.ingestionTime.toISOString(),
    authorizedLinkId: input.authorizedLinkId,
  };
}

/**
 * NC-06 / P4-A contract: operational persistence must not key on global VIN alone.
 */
export function assertHmTelemetryPersistenceIdentityScope(scope: {
  vin: string;
  authorizedVehicleDataSourceLinkId: string | null;
  tenantOrganizationId: string | null;
}): void {
  if (!scope.authorizedVehicleDataSourceLinkId) {
    throw new Error('HM_TELEMETRY_IDENTITY_SCOPE: VIN-only persistence denied (authorized link required)');
  }
  if (!scope.tenantOrganizationId) {
    throw new Error('HM_TELEMETRY_IDENTITY_SCOPE: tenant organization scope required');
  }
  if (!scope.vin?.trim()) {
    throw new Error('HM_TELEMETRY_IDENTITY_SCOPE: vin required when link-scoped');
  }
}