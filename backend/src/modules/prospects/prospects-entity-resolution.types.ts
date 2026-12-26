/** Deterministic entity resolution outcomes per ENTITY_RESOLUTION_CONTRACT.md */
export type ProspectEntityResolutionOutcome =
  | 'MATCH_UNIQUE'
  | 'MATCH_AMBIGUOUS'
  | 'NO_MATCH'
  | 'BLOCKED_SUPPRESSION';

export type ProspectEntityResolutionAddressInput = {
  street?: string | null;
  postalCode?: string | null;
  city?: string | null;
  country?: string | null;
};

/** Raw import / research row fields before normalization. */
export type ProspectEntityResolutionRawInput = {
  companyName?: string | null;
  brandName?: string | null;
  websiteUrl?: string | null;
  phone?: string | null;
  email?: string | null;
  vatId?: string | null;
  address?: ProspectEntityResolutionAddressInput | null;
  /** Ignored for global identity matching (DURABLE_RESEARCH_IDENTITY_CONTRACT). */
  externalResearchId?: string | null;
  externalResearchNamespace?: string | null;
};

export type ProspectEntityResolutionNormalizedSignals = {
  legalNameNormalized: string | null;
  domainNormalized: string | null;
  phoneE164Normalized: string | null;
  vatIdNormalized: string | null;
  addressNormalized: string | null;
};

export type ProspectEntityResolutionCandidate = {
  prospectId: string;
  signals: ProspectEntityResolutionNormalizedSignals;
  suppressed?: boolean;
  suppressionReason?: string | null;
};

export type ProspectEntityResolutionMatchKind =
  | 'vat'
  | 'legal_name_with_contact'
  | 'legal_name'
  | 'domain_with_legal_name'
  | 'domain_only'
  | 'phone_with_legal_name'
  | 'address_with_legal_name';

export type ProspectEntityResolutionResult = {
  outcome: ProspectEntityResolutionOutcome;
  matchedProspectIds: string[];
  /** Primary match kinds per candidate id (diagnostics for preview/confirm). */
  matchKindsByProspectId: Record<string, ProspectEntityResolutionMatchKind[]>;
  normalizedIncoming: ProspectEntityResolutionNormalizedSignals;
  suppressionReason?: string | null;
};