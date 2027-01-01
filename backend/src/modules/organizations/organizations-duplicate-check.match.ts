import {
  normalizeOrganizationDuplicateCheckSignals,
  type OrganizationDuplicateCheckNormalizedSignals,
  type OrganizationDuplicateCheckRawInput,
} from './utils/organizations-entity-resolution-normalize';
import type {
  OrganizationDuplicateCheckOutcome,
  OrganizationDuplicateCheckResult,
  OrganizationDuplicateMatchKind,
  OrganizationDuplicateCheckCandidateResult,
} from './organizations-duplicate-check.types';

export type OrganizationDuplicateMatchCandidate = {
  organizationId: string;
  companyName: string;
  legalCompanyName: string | null;
  status: string;
  signals: OrganizationDuplicateCheckNormalizedSignals;
};

function signalsEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  return Boolean(a && b && a === b);
}

type ScoredCandidate = {
  candidate: OrganizationDuplicateMatchCandidate;
  kinds: OrganizationDuplicateMatchKind[];
};

function scoreCandidate(
  incoming: OrganizationDuplicateCheckNormalizedSignals,
  candidate: OrganizationDuplicateMatchCandidate,
): ScoredCandidate | null {
  const c = candidate.signals;
  const kinds: OrganizationDuplicateMatchKind[] = [];

  if (signalsEqual(incoming.vatIdNormalized, c.vatIdNormalized)) {
    kinds.push('vat');
  }

  if (signalsEqual(incoming.taxIdNormalized, c.taxIdNormalized)) {
    kinds.push('tax_id');
  }

  const legalMatch = signalsEqual(incoming.legalNameNormalized, c.legalNameNormalized);
  const domainMatch = signalsEqual(incoming.domainNormalized, c.domainNormalized);
  const phoneMatch = signalsEqual(incoming.phoneE164Normalized, c.phoneE164Normalized);
  const addressMatch = signalsEqual(incoming.addressNormalized, c.addressNormalized);

  if (legalMatch) {
    if (domainMatch || phoneMatch || addressMatch) {
      kinds.push('legal_name_with_contact');
    } else {
      kinds.push('legal_name');
    }
  }

  if (domainMatch) {
    if (legalMatch) {
      if (!kinds.includes('domain_with_legal_name')) {
        kinds.push('domain_with_legal_name');
      }
    } else {
      kinds.push('domain_only');
    }
  }

  if (phoneMatch && legalMatch && !kinds.includes('legal_name_with_contact')) {
    kinds.push('phone_with_legal_name');
  }

  if (addressMatch && legalMatch && !kinds.includes('legal_name_with_contact')) {
    kinds.push('address_with_legal_name');
  }

  if (kinds.length === 0) return null;
  return { candidate, kinds };
}

/** Strong per PRS-AF-004 §1.2 — legal-name-only and domain-only are never strong. */
export function isOrganizationDuplicateStrongMatch(
  kinds: OrganizationDuplicateMatchKind[],
): boolean {
  if (kinds.includes('vat')) return true;
  return (
    kinds.includes('legal_name_with_contact') ||
    kinds.includes('domain_with_legal_name') ||
    kinds.includes('phone_with_legal_name') ||
    kinds.includes('address_with_legal_name')
  );
}

function scoreBandForKinds(kinds: OrganizationDuplicateMatchKind[]): 'strong' | 'weak' {
  return isOrganizationDuplicateStrongMatch(kinds) ? 'strong' : 'weak';
}

function toCandidateResults(scored: ScoredCandidate[]): OrganizationDuplicateCheckCandidateResult[] {
  return scored.map((item) => ({
    organizationId: item.candidate.organizationId,
    companyName: item.candidate.companyName,
    legalCompanyName: item.candidate.legalCompanyName,
    status: item.candidate.status,
    matchKinds: item.kinds,
    scoreBand: scoreBandForKinds(item.kinds),
  }));
}

function buildResult(
  outcome: OrganizationDuplicateCheckOutcome,
  checkId: string,
  normalized: OrganizationDuplicateCheckNormalizedSignals,
  scored: ScoredCandidate[],
): OrganizationDuplicateCheckResult {
  return {
    outcome,
    checkId,
    normalized,
    candidates: toCandidateResults(scored),
  };
}

export function classifyOrganizationDuplicateCheck(
  rawInput: OrganizationDuplicateCheckRawInput,
  candidates: OrganizationDuplicateMatchCandidate[],
  checkId: string,
): OrganizationDuplicateCheckResult {
  const incoming = normalizeOrganizationDuplicateCheckSignals(rawInput);
  const hasAnySignal = Object.values(incoming).some(Boolean);
  if (!hasAnySignal || candidates.length === 0) {
    return buildResult('NO_MATCH', checkId, incoming, []);
  }

  const scored = candidates
    .map((c) => scoreCandidate(incoming, c))
    .filter((s): s is ScoredCandidate => s !== null);

  if (scored.length === 0) {
    return buildResult('NO_MATCH', checkId, incoming, []);
  }

  const strongMatches = scored.filter((s) => isOrganizationDuplicateStrongMatch(s.kinds));
  const weakOnlyMatches = scored.filter((s) => !isOrganizationDuplicateStrongMatch(s.kinds));

  if (strongMatches.length === 1) {
    return buildResult('MATCH_UNIQUE', checkId, incoming, strongMatches);
  }
  if (strongMatches.length > 1) {
    return buildResult('MATCH_AMBIGUOUS', checkId, incoming, strongMatches);
  }

  if (weakOnlyMatches.length > 0) {
    return buildResult('MATCH_AMBIGUOUS', checkId, incoming, weakOnlyMatches);
  }

  return buildResult('NO_MATCH', checkId, incoming, []);
}