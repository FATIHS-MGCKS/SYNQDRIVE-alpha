import {
  classifyOrganizationDuplicateCheck,
  isOrganizationDuplicateStrongMatch,
} from './organizations-duplicate-check.match';
import type { OrganizationDuplicateMatchCandidate } from './organizations-duplicate-check.match';
import type { OrganizationDuplicateCheckNormalizedSignals } from './utils/organizations-entity-resolution-normalize';

const checkId = '00000000-0000-4000-8000-000000000001';

const baseSignals: OrganizationDuplicateCheckNormalizedSignals = {
  legalNameNormalized: 'muster autovermietung',
  domainNormalized: 'muster-rent.example',
  phoneE164Normalized: '+49301234567',
  vatIdNormalized: null,
  taxIdNormalized: null,
  addressNormalized: 'hauptstr 1|10115|berlin|DE',
};

function candidate(
  id: string,
  signals: OrganizationDuplicateCheckNormalizedSignals,
): OrganizationDuplicateMatchCandidate {
  return {
    organizationId: id,
    companyName: 'Display',
    legalCompanyName: 'Legal',
    status: 'ACTIVE',
    signals,
  };
}

describe('organizations duplicate-check matching', () => {
  it('strong match kinds exclude legal_name-only', () => {
    expect(isOrganizationDuplicateStrongMatch(['legal_name'])).toBe(false);
    expect(isOrganizationDuplicateStrongMatch(['domain_only'])).toBe(false);
    expect(isOrganizationDuplicateStrongMatch(['vat'])).toBe(true);
    expect(isOrganizationDuplicateStrongMatch(['legal_name_with_contact'])).toBe(true);
  });

  it('MATCH_UNIQUE on VAT', () => {
    const result = classifyOrganizationDuplicateCheck(
      { vatId: 'DE123456789' },
      [
        candidate('org-vat', {
          ...baseSignals,
          vatIdNormalized: 'DE123456789',
          legalNameNormalized: 'other',
        }),
      ],
      checkId,
    );
    expect(result.outcome).toBe('MATCH_UNIQUE');
    expect(result.candidates[0]?.scoreBand).toBe('strong');
    expect(result.candidates[0]?.matchKinds).toContain('vat');
  });

  it('MATCH_AMBIGUOUS for two legal-name-only collisions', () => {
    const result = classifyOrganizationDuplicateCheck(
      { legalCompanyName: 'Muster Autovermietung GmbH' },
      [candidate('org-1', baseSignals), candidate('org-2', { ...baseSignals, domainNormalized: 'x.example' })],
      checkId,
    );
    expect(result.outcome).toBe('MATCH_AMBIGUOUS');
    expect(result.candidates.every((c) => c.scoreBand === 'weak')).toBe(true);
  });

  it('MATCH_AMBIGUOUS for single legal-name-only match (never UNIQUE)', () => {
    const result = classifyOrganizationDuplicateCheck(
      { legalCompanyName: 'Muster Autovermietung GmbH' },
      [candidate('org-1', baseSignals)],
      checkId,
    );
    expect(result.outcome).toBe('MATCH_AMBIGUOUS');
  });

  it('MATCH_AMBIGUOUS for domain without legal name', () => {
    const result = classifyOrganizationDuplicateCheck(
      { companyName: 'Other GmbH', websiteUrl: 'https://muster-rent.example' },
      [candidate('org-1', baseSignals)],
      checkId,
    );
    expect(result.outcome).toBe('MATCH_AMBIGUOUS');
  });

  it('NO_MATCH when no alignment', () => {
    const result = classifyOrganizationDuplicateCheck(
      { companyName: 'Unrelated GmbH', vatId: 'DE000' },
      [candidate('org-1', baseSignals)],
      checkId,
    );
    expect(result.outcome).toBe('NO_MATCH');
    expect(result.candidates).toHaveLength(0);
  });

  it('taxId-only match is weak and never MATCH_UNIQUE', () => {
    const result = classifyOrganizationDuplicateCheck(
      { taxId: '12/345/67890' },
      [
        candidate('org-tax', {
          ...baseSignals,
          legalNameNormalized: null,
          domainNormalized: null,
          taxIdNormalized: '1234567890',
        }),
      ],
      checkId,
    );
    expect(result.outcome).toBe('MATCH_AMBIGUOUS');
    expect(result.candidates[0]?.matchKinds).toEqual(['tax_id']);
    expect(result.candidates[0]?.scoreBand).toBe('weak');
  });

  it('includes checkId in result', () => {
    const result = classifyOrganizationDuplicateCheck({ companyName: 'X' }, [], checkId);
    expect(result.checkId).toBe(checkId);
  });
});