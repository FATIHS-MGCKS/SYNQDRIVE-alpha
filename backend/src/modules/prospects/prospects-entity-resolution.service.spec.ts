import {
  normalizeProspectLegalName,
  normalizeProspectPhoneE164,
  normalizeProspectRegistrableDomain,
  normalizeProspectVatId,
} from './prospects-entity-resolution-normalize';
import {
  classifyProspectEntityResolution,
  ProspectsEntityResolutionService,
} from './prospects-entity-resolution.service';
import type { ProspectEntityResolutionCandidate } from './prospects-entity-resolution.types';

describe('prospects entity resolution normalization', () => {
  it('strips German legal suffixes and collapses whitespace', () => {
    expect(normalizeProspectLegalName('  Muster Autovermietung GmbH  ')).toBe('muster autovermietung');
    expect(normalizeProspectLegalName('Demo AG')).toBe('demo');
  });

  it('extracts registrable domain with www stripped', () => {
    expect(normalizeProspectRegistrableDomain('https://www.rentals.example/shop')).toBe(
      'rentals.example',
    );
    expect(normalizeProspectRegistrableDomain('shop.brand.co.uk')).toBe('brand.co.uk');
  });

  it('normalizes VAT to alphanumeric uppercase', () => {
    expect(normalizeProspectVatId('de 123 456 789')).toBe('DE123456789');
  });

  it('normalizes German phone toward E.164', () => {
    expect(normalizeProspectPhoneE164('030 1234567', 'DE')).toBe('+49301234567');
    expect(normalizeProspectPhoneE164('+43 1 234567', 'AT')).toBe('+431234567');
  });
});

describe('classifyProspectEntityResolution', () => {
  const baseSignals = {
    legalNameNormalized: 'muster autovermietung',
    domainNormalized: 'muster-rent.example',
    phoneE164Normalized: '+49301234567',
    vatIdNormalized: null,
    addressNormalized: 'hauptstr 1|10115|berlin|DE',
  } satisfies ProspectEntityResolutionCandidate['signals'];

  it('returns NO_MATCH when no candidates align', () => {
    const result = classifyProspectEntityResolution(
      { companyName: 'Other GmbH', websiteUrl: 'https://other.example' },
      [{ prospectId: 'p1', signals: baseSignals }],
    );
    expect(result.outcome).toBe('NO_MATCH');
  });

  it('returns MATCH_UNIQUE on VAT match', () => {
    const incoming = { companyName: 'Unrelated', vatId: 'DE999' };
    const candidates: ProspectEntityResolutionCandidate[] = [
      {
        prospectId: 'p-vat',
        signals: { ...baseSignals, vatIdNormalized: 'DE999', legalNameNormalized: 'other' },
      },
    ];
    expect(classifyProspectEntityResolution(incoming, candidates).outcome).toBe('MATCH_UNIQUE');
  });

  it('does not match on external_research_id alone', () => {
    const result = classifyProspectEntityResolution(
      {
        companyName: 'Unknown Co',
        externalResearchId: 'row-42',
        externalResearchNamespace: 'tool.a',
      },
      [{ prospectId: 'p1', signals: baseSignals }],
    );
    expect(result.outcome).toBe('NO_MATCH');
  });

  it('returns MATCH_AMBIGUOUS when two prospects share legal name', () => {
    const incoming = { companyName: 'Muster Autovermietung GmbH' };
    const candidates: ProspectEntityResolutionCandidate[] = [
      { prospectId: 'p1', signals: baseSignals },
      { prospectId: 'p2', signals: { ...baseSignals, domainNormalized: 'other.example' } },
    ];
    expect(classifyProspectEntityResolution(incoming, candidates).outcome).toBe('MATCH_AMBIGUOUS');
  });

  it('returns MATCH_AMBIGUOUS for domain-only match without legal name', () => {
    const incoming = { companyName: 'Different Legal Name GmbH', websiteUrl: 'muster-rent.example' };
    const candidates: ProspectEntityResolutionCandidate[] = [
      { prospectId: 'p1', signals: baseSignals },
    ];
    expect(classifyProspectEntityResolution(incoming, candidates).outcome).toBe('MATCH_AMBIGUOUS');
  });

  it('returns BLOCKED_SUPPRESSION for unique strong match on suppressed prospect', () => {
    const incoming = {
      companyName: 'Muster Autovermietung GmbH',
      websiteUrl: 'https://muster-rent.example',
    };
    const candidates: ProspectEntityResolutionCandidate[] = [
      {
        prospectId: 'p-sup',
        signals: baseSignals,
        suppressed: true,
        suppressionReason: 'GDPR_ERASURE',
      },
    ];
    const result = classifyProspectEntityResolution(incoming, candidates);
    expect(result.outcome).toBe('BLOCKED_SUPPRESSION');
    expect(result.suppressionReason).toBe('GDPR_ERASURE');
  });
});

describe('ProspectsEntityResolutionService', () => {
  it('classifies normalized research row payloads', () => {
    const svc = new ProspectsEntityResolutionService();
    const row = {
      company_name: 'Muster Autovermietung GmbH',
      business_type: 'RENTAL',
      website_url: 'https://muster-rent.example',
      phone: '030 1234567',
      street: 'Hauptstr 1',
      postal_code: '10115',
      city: 'Berlin',
      country: 'DE',
    };
    const result = svc.classifyResearchRow(row, [
      {
        prospectId: 'p1',
        signals: {
          legalNameNormalized: 'muster autovermietung',
          domainNormalized: 'muster-rent.example',
          phoneE164Normalized: '+49301234567',
          vatIdNormalized: null,
          addressNormalized: 'hauptstr 1|10115|berlin|DE',
        },
      },
    ]);
    expect(result.outcome).toBe('MATCH_UNIQUE');
  });
});