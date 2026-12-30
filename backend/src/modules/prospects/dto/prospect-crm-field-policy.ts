/**
 * CRM vs research write guards (PRS-OD-002 / CANONICAL_DATA_MODEL).
 * Import and research admission must not set CRM-operational fields directly.
 */

/** Keys rejected on CSV/legacy import row bodies (CRM_FIELD_PROTECTED on import paths). */
export const PROSPECT_CRM_PROTECTED_ON_IMPORT: ReadonlySet<string> = new Set([
  'status',
  'priority',
  'assignedToUserId',
  'assigned_to_user_id',
  'convertedOrgId',
  'converted_org_id',
  'lastContactedAt',
  'last_contacted_at',
  'internalAcquisitionNotes',
  'internal_acquisition_notes',
  'lockVersion',
  'lock_version',
  'currentAdmittedSnapshotId',
  'current_admitted_snapshot_id',
  'legacyCanonicalBackfilledAt',
  'legacy_canonical_backfilled_at',
  'createdByUserId',
  'updatedByUserId',
  'createdAt',
  'updatedAt',
]);

/** Keys that must not appear on manual CRM PATCH (system / conversion / admission). */
export const PROSPECT_FORBIDDEN_ON_CRM_UPDATE: ReadonlySet<string> = new Set([
  'id',
  'status',
  'convertedOrgId',
  'converted_org_id',
  'currentAdmittedSnapshotId',
  'current_admitted_snapshot_id',
  'legacyCanonicalBackfilledAt',
  'legacy_canonical_backfilled_at',
  'createdByUserId',
  'updatedByUserId',
  'createdAt',
  'updatedAt',
  'exportRecordRef',
  'export_record_ref',
]);

export type ProspectCrmFieldViolation = { field: string; code: 'CRM_FIELD_PROTECTED' };

export function findProspectCrmProtectedImportKeys(
  body: Record<string, unknown>,
): ProspectCrmFieldViolation[] {
  const violations: ProspectCrmFieldViolation[] = [];
  for (const key of Object.keys(body)) {
    if (PROSPECT_CRM_PROTECTED_ON_IMPORT.has(key)) {
      violations.push({ field: key, code: 'CRM_FIELD_PROTECTED' });
    }
  }
  return violations;
}

export function findProspectForbiddenCrmUpdateKeys(
  body: Record<string, unknown>,
): ProspectCrmFieldViolation[] {
  const violations: ProspectCrmFieldViolation[] = [];
  for (const key of Object.keys(body)) {
    if (PROSPECT_FORBIDDEN_ON_CRM_UPDATE.has(key)) {
      violations.push({ field: key, code: 'CRM_FIELD_PROTECTED' });
    }
  }
  return violations;
}