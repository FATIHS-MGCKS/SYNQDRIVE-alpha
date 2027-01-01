import { ProspectConversionRoute } from '@prisma/client';
import type { OrganizationDuplicateCheckResult } from '@modules/organizations/organizations-duplicate-check.types';
import { routeProspectConversionDuplicateOutcome } from './prospect-conversion-routing';

function duplicate(
  partial: Partial<OrganizationDuplicateCheckResult>,
): OrganizationDuplicateCheckResult {
  return {
    outcome: 'NO_MATCH',
    checkId: 'check-1',
    normalized: {
      legalNameNormalized: null,
      domainNormalized: null,
      phoneE164Normalized: null,
      vatIdNormalized: null,
      taxIdNormalized: null,
      addressNormalized: null,
    },
    candidates: [],
    ...partial,
  };
}

describe('routeProspectConversionDuplicateOutcome', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';

  it('MATCH_UNIQUE → link-existing only', () => {
    const result = routeProspectConversionDuplicateOutcome(
      duplicate({
        outcome: 'MATCH_UNIQUE',
        candidates: [
          {
            organizationId: 'org-1',
            companyName: 'Acme',
            legalCompanyName: null,
            status: 'ACTIVE',
            matchKinds: ['vat'],
            scoreBand: 'strong',
          },
        ],
      }),
      prospectId,
    );
    expect(result.route).toBe(ProspectConversionRoute.LINK_EXISTING);
    if (result.route === ProspectConversionRoute.LINK_EXISTING) {
      expect(result.organizationId).toBe('org-1');
    }
  });

  it('MATCH_AMBIGUOUS → blocked manual', () => {
    const result = routeProspectConversionDuplicateOutcome(
      duplicate({ outcome: 'MATCH_AMBIGUOUS' }),
      prospectId,
    );
    expect(result.route).toBe(ProspectConversionRoute.BLOCKED_MANUAL);
    if (result.route === ProspectConversionRoute.BLOCKED_MANUAL) {
      expect(result.reason).toBe('MATCH_AMBIGUOUS');
      expect(result.errorCode).toBe('ENTITY_AMBIGUOUS');
    }
  });

  it('prefetchTruncated → blocked manual', () => {
    const result = routeProspectConversionDuplicateOutcome(
      duplicate({ outcome: 'NO_MATCH', prefetchTruncated: true }),
      prospectId,
    );
    expect(result.route).toBe(ProspectConversionRoute.BLOCKED_MANUAL);
    if (result.route === ProspectConversionRoute.BLOCKED_MANUAL) {
      expect(result.reason).toBe('PREFETCH_TRUNCATED');
    }
  });

  it('NO_MATCH → create path with lock seed', () => {
    const result = routeProspectConversionDuplicateOutcome(
      duplicate({
        outcome: 'NO_MATCH',
        normalized: {
          legalNameNormalized: 'acme gmbh',
          domainNormalized: 'acme.example',
          phoneE164Normalized: null,
          vatIdNormalized: null,
          taxIdNormalized: null,
          addressNormalized: null,
        },
      }),
      prospectId,
    );
    expect(result.route).toBe(ProspectConversionRoute.CREATE_NEW);
    if (result.route === ProspectConversionRoute.CREATE_NEW) {
      expect(result.lockSeed).toContain('legal-domain');
    }
  });
});