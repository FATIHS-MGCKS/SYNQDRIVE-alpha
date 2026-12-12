import type { HmWebhookPayloadDto } from './dto/high-mobility.dto';

export type HmNormalizedWebhookPayload = HmWebhookPayloadDto & {
  canonicalEvent: string;
  providerEventType?: string;
  providerEventAction?: string;
  applicationId?: string;
};

function readString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function mapFleetClearanceAction(action: string): string | null {
  const normalized = action.toLowerCase().trim();
  if (normalized === 'approved' || normalized === 'approve') return 'fleet_clearance.approved';
  if (normalized === 'rejected' || normalized === 'reject') return 'fleet_clearance.rejected';
  if (normalized === 'revoked' || normalized === 'revoke') return 'fleet_clearance.revoked';
  return null;
}

/**
 * Normalize HM webhook JSON — flat legacy DTO or nested `fleet_clearance_changed` (HM-F-027).
 */
export function normalizeHmWebhookPayload(raw: unknown): HmNormalizedWebhookPayload {
  if (raw == null || typeof raw !== 'object') {
    return { event: 'unknown', canonicalEvent: 'unknown' };
  }

  const body = raw as Record<string, unknown>;
  const flatEvent = readString(body.event);
  const flatVin = readString(body.vin);
  const flatVehicleId = readString(body.vehicleId);
  const flatStatus = readString(body.status);

  const vehicleObj =
    body.vehicle && typeof body.vehicle === 'object'
      ? (body.vehicle as Record<string, unknown>)
      : undefined;
  const eventObj =
    body.event && typeof body.event === 'object' && !Array.isArray(body.event)
      ? (body.event as Record<string, unknown>)
      : undefined;
  const applicationObj =
    body.application && typeof body.application === 'object'
      ? (body.application as Record<string, unknown>)
      : undefined;

  const nestedVin = readString(vehicleObj?.vin);
  const nestedVehicleId =
    readString(vehicleObj?.id) ?? readString(vehicleObj?.vehicle_id);
  const providerEventType = readString(eventObj?.type);
  const providerEventAction = readString(eventObj?.action);
  const applicationId = readString(applicationObj?.id);

  const vin = nestedVin ?? flatVin;
  const vehicleId = nestedVehicleId ?? flatVehicleId;

  let canonicalEvent = flatEvent ?? 'unknown';
  if (providerEventType === 'fleet_clearance_changed' && providerEventAction) {
    canonicalEvent =
      mapFleetClearanceAction(providerEventAction) ??
      `fleet_clearance.${providerEventAction.toLowerCase()}`;
  } else if (!flatEvent && providerEventType) {
    canonicalEvent = providerEventType;
  }

  const data =
    body.data && typeof body.data === 'object'
      ? (body.data as Record<string, unknown>)
      : undefined;

  return {
    event: canonicalEvent,
    canonicalEvent,
    vin,
    vehicleId,
    status: flatStatus,
    timestamp: readString(body.timestamp),
    data,
    providerEventType,
    providerEventAction,
    applicationId,
  };
}