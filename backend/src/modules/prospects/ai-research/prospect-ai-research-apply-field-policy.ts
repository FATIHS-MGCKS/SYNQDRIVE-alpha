import { findProspectCrmProtectedImportKeys } from '../dto/prospect-crm-field-policy';

/** Research-owned prospect scalars admit-able from AI proposals (camelCase keys). */
export const PROSPECT_AI_RESEARCH_APPLYABLE_FIELD_KEYS: ReadonlySet<string> = new Set([
  'companyName',
  'businessType',
  'website',
  'phone',
  'email',
  'contactName',
  'city',
  'country',
  'fleetSizeEstimate',
  'notes',
]);

export type ProspectAiApplyFieldIssue = {
  fieldKey: string;
  code: 'CRM_FIELD_PROTECTED' | 'FIELD_NOT_APPLYABLE';
  message: string;
};

export function classifyAiResearchApplyFieldKey(fieldKey: string): ProspectAiApplyFieldIssue | null {
  const trimmed = fieldKey.trim();
  if (!trimmed) {
    return {
      fieldKey,
      code: 'FIELD_NOT_APPLYABLE',
      message: 'Empty field key',
    };
  }
  const crmHit = findProspectCrmProtectedImportKeys({ [trimmed]: 'x' });
  if (crmHit.length > 0) {
    return {
      fieldKey: trimmed,
      code: 'CRM_FIELD_PROTECTED',
      message: `CRM-protected field "${trimmed}" cannot be applied from AI research`,
    };
  }
  if (!PROSPECT_AI_RESEARCH_APPLYABLE_FIELD_KEYS.has(trimmed)) {
    return {
      fieldKey: trimmed,
      code: 'FIELD_NOT_APPLYABLE',
      message: `Field "${trimmed}" is not applyable from AI research proposals`,
    };
  }
  return null;
}