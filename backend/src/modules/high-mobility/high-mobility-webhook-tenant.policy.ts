/**
 * P2-C tenant / vehicle ownership boundary for async HM webhook processing.
 */
export function isHmWebhookTenantBoundaryViolation(
  hmOrganizationId: string | null | undefined,
  linkedVehicleOrganizationId: string | null | undefined,
): boolean {
  if (!hmOrganizationId || !linkedVehicleOrganizationId) return false;
  return hmOrganizationId !== linkedVehicleOrganizationId;
}