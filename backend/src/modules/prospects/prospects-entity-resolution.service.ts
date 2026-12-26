import { Injectable } from '@nestjs/common';
import {
  normalizeProspectEntitySignals,
  prospectEntityResolutionRawFromResearchRow,
} from './prospects-entity-resolution-normalize';
import type {
  ProspectEntityResolutionCandidate,
  ProspectEntityResolutionMatchKind,
  ProspectEntityResolutionNormalizedSignals,
  ProspectEntityResolutionRawInput,
  ProspectEntityResolutionResult,
} from './prospects-entity-resolution.types';

function signalsEqual(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
  return Boolean(a && b && a === b);
}

type ScoredCandidate = {
  candidate: ProspectEntityResolutionCandidate;
  kinds: ProspectEntityResolutionMatchKind[];
};

function scoreCandidate(
  incoming: ProspectEntityResolutionNormalizedSignals,
  candidate: ProspectEntityResolutionCandidate,
): ScoredCandidate | null {
  const c = candidate.signals;
  const kinds: ProspectEntityResolutionMatchKind[] = [];

  if (signalsEqual(incoming.vatIdNormalized, c.vatIdNormalized)) {
    kinds.push('vat');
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

function isStrongUniqueMatch(kinds: ProspectEntityResolutionMatchKind[]): boolean {
  if (kinds.includes('vat')) return true;
  if (
    kinds.includes('legal_name_with_contact') ||
    kinds.includes('domain_with_legal_name') ||
    kinds.includes('phone_with_legal_name') ||
    kinds.includes('address_with_legal_name')
  ) {
    return true;
  }
  if (kinds.includes('legal_name') && kinds.length === 1) return true;
  return false;
}

function buildResult(
  outcome: ProspectEntityResolutionResult['outcome'],
  incoming: ProspectEntityResolutionNormalizedSignals,
  scored: ScoredCandidate[],
  suppressionReason?: string | null,
): ProspectEntityResolutionResult {
  const matchKindsByProspectId: Record<string, ProspectEntityResolutionMatchKind[]> = {};
  for (const item of scored) {
    matchKindsByProspectId[item.candidate.prospectId] = item.kinds;
  }
  return {
    outcome,
    matchedProspectIds: scored.map((s) => s.candidate.prospectId),
    matchKindsByProspectId,
    normalizedIncoming: incoming,
    suppressionReason: suppressionReason ?? null,
  };
}

/**
 * Pure deterministic entity resolution — no Prisma, no external_research_id as global key.
 */
export function classifyProspectEntityResolution(
  rawInput: ProspectEntityResolutionRawInput,
  candidates: ProspectEntityResolutionCandidate[],
): ProspectEntityResolutionResult {
  const incoming = normalizeProspectEntitySignals(rawInput);
  const hasAnySignal = Object.values(incoming).some(Boolean);
  if (!hasAnySignal || candidates.length === 0) {
    return buildResult('NO_MATCH', incoming, []);
  }

  const scored = candidates
    .map((c) => scoreCandidate(incoming, c))
    .filter((s): s is ScoredCandidate => s !== null);

  if (scored.length === 0) {
    return buildResult('NO_MATCH', incoming, []);
  }

  const domainOnlyMatches = scored.filter((s) =>
    s.kinds.every((k) => k === 'domain_only'),
  );
  const strongMatches = scored.filter((s) => isStrongUniqueMatch(s.kinds));

  let effective = strongMatches;
  if (effective.length === 0 && domainOnlyMatches.length === 1) {
    return buildResult('MATCH_AMBIGUOUS', incoming, domainOnlyMatches);
  }
  if (effective.length === 0 && domainOnlyMatches.length > 1) {
    return buildResult('MATCH_AMBIGUOUS', incoming, domainOnlyMatches);
  }
  if (effective.length === 0) {
    return buildResult('NO_MATCH', incoming, []);
  }

  if (effective.length > 1) {
    return buildResult('MATCH_AMBIGUOUS', incoming, effective);
  }

  const winner = effective[0]!;
  if (winner.candidate.suppressed) {
    return buildResult(
      'BLOCKED_SUPPRESSION',
      incoming,
      [winner],
      winner.candidate.suppressionReason ?? 'SUPPRESSED',
    );
  }

  return buildResult('MATCH_UNIQUE', incoming, [winner]);
}

@Injectable()
export class ProspectsEntityResolutionService {
  normalizeSignals(raw: ProspectEntityResolutionRawInput) {
    return normalizeProspectEntitySignals(raw);
  }

  rawFromResearchRow(row: Record<string, unknown>) {
    return prospectEntityResolutionRawFromResearchRow(row);
  }

  classify(
    rawInput: ProspectEntityResolutionRawInput,
    candidates: ProspectEntityResolutionCandidate[],
  ): ProspectEntityResolutionResult {
    return classifyProspectEntityResolution(rawInput, candidates);
  }

  classifyResearchRow(
    row: Record<string, unknown>,
    candidates: ProspectEntityResolutionCandidate[],
  ): ProspectEntityResolutionResult {
    return classifyProspectEntityResolution(
      prospectEntityResolutionRawFromResearchRow(row),
      candidates,
    );
  }
}