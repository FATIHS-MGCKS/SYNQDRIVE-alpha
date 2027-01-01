import type { OrganizationDuplicateCheckNormalizedSignals } from './utils/organizations-entity-resolution-normalize';

export type OrganizationDuplicateCheckOutcome =
  | 'MATCH_UNIQUE'
  | 'MATCH_AMBIGUOUS'
  | 'NO_MATCH';

export type OrganizationDuplicateMatchKind =
  | 'vat'
  | 'tax_id'
  | 'legal_name_with_contact'
  | 'legal_name'
  | 'domain_with_legal_name'
  | 'domain_only'
  | 'phone_with_legal_name'
  | 'address_with_legal_name';

export type OrganizationDuplicateCheckCandidateResult = {
  organizationId: string;
  companyName: string;
  legalCompanyName: string | null;
  status: string;
  matchKinds: OrganizationDuplicateMatchKind[];
  scoreBand: 'strong' | 'weak';
};

export type OrganizationDuplicateCheckResult = {
  outcome: OrganizationDuplicateCheckOutcome;
  checkId: string;
  normalized: OrganizationDuplicateCheckNormalizedSignals;
  candidates: OrganizationDuplicateCheckCandidateResult[];
  /** True when signal-scoped prefetch hit the configured row limit — fail-closed to ambiguous. */
  prefetchTruncated?: boolean;
};