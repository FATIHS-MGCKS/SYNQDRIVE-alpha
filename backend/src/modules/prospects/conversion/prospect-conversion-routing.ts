import { ProspectConversionRoute } from '@prisma/client';
import type { OrganizationDuplicateCheckResult } from '@modules/organizations/organizations-duplicate-check.types';
import type { ProspectConversionRouteDecision } from './prospect-conversion.types';

export function prospectConversionOrgCreateLockSeedFromDuplicate(
  duplicate: OrganizationDuplicateCheckResult,
  fallbackProspectId: string,
): string {
  const vat = duplicate.normalized.vatIdNormalized?.trim();
  if (vat) return `vat:${vat}`;
  const domain = duplicate.normalized.domainNormalized?.trim();
  const legal = duplicate.normalized.legalNameNormalized?.trim();
  if (legal && domain) return `legal-domain:${legal}:${domain}`;
  return `prospect:${fallbackProspectId}`;
}

export function routeProspectConversionDuplicateOutcome(
  duplicate: OrganizationDuplicateCheckResult,
  prospectId: string,
): ProspectConversionRouteDecision {
  if (duplicate.prefetchTruncated) {
    return {
      route: ProspectConversionRoute.BLOCKED_MANUAL,
      reason: 'PREFETCH_TRUNCATED',
      duplicate,
      errorCode: 'ENTITY_AMBIGUOUS',
    };
  }

  if (duplicate.outcome === 'MATCH_AMBIGUOUS') {
    return {
      route: ProspectConversionRoute.BLOCKED_MANUAL,
      reason: 'MATCH_AMBIGUOUS',
      duplicate,
      errorCode: 'ENTITY_AMBIGUOUS',
    };
  }

  if (duplicate.outcome === 'MATCH_UNIQUE') {
    const organizationId = duplicate.candidates[0]?.organizationId;
    if (!organizationId) {
      return {
        route: ProspectConversionRoute.BLOCKED_MANUAL,
        reason: 'DUPLICATE_CHECK_FAILED',
        duplicate,
        errorCode: 'ENTITY_AMBIGUOUS',
      };
    }
    return {
      route: ProspectConversionRoute.LINK_EXISTING,
      organizationId,
      duplicate,
    };
  }

  return {
    route: ProspectConversionRoute.CREATE_NEW,
    duplicate,
    lockSeed: prospectConversionOrgCreateLockSeedFromDuplicate(duplicate, prospectId),
  };
}