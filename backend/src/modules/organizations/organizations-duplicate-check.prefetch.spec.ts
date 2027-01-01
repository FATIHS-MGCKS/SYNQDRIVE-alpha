import { Prisma } from '@prisma/client';
import {
  applyPrefetchTruncationFailClosed,
  buildSignalScopedPrefetchOrClauses,
  identifierRecallNeedles,
  legalNameRecallTokens,
  phoneRecallNeedles,
} from './organizations-duplicate-check.prefetch';

describe('organizations duplicate-check prefetch (S-001)', () => {
  it('scopes VAT prefetch to vatId contains (not column non-null)', () => {
    const clauses = buildSignalScopedPrefetchOrClauses({
      legalNameNormalized: null,
      domainNormalized: null,
      phoneE164Normalized: null,
      vatIdNormalized: 'DE123456789',
      taxIdNormalized: null,
      addressNormalized: null,
    });
    expect(
      clauses.some(
        (c) =>
          'vatId' in c &&
          (c as { vatId: Prisma.StringFilter }).vatId.contains === 'DE123456789',
      ),
    ).toBe(true);
    expect(clauses.some((c) => 'companyName' in c)).toBe(false);
  });

  it('VAT recall needles include spaced digit groups for formatted DB VAT', () => {
    const needles = identifierRecallNeedles('DE123456789');
    expect(needles).toEqual(expect.arrayContaining(['123 456 789', 'DE 123 456 789']));
  });

  it('phone recall needles include national spacing variants', () => {
    const needles = phoneRecallNeedles('+49301234567', '030 1234567');
    expect(needles).toContain('030 1234567');
    expect(needles.some((n) => n.startsWith('030'))).toBe(true);
  });

  it('legal name recall includes umlaut token variants', () => {
    const tokens = legalNameRecallTokens('mueller autovermietung', {
      companyName: 'Müller Autovermietung GmbH',
    });
    expect(tokens.some((t) => t.toLowerCase().includes('müller') || t === 'Müller')).toBe(true);
  });

  it('legal-name prefetch uses distinctive token contains on companyName', () => {
    const clauses = buildSignalScopedPrefetchOrClauses(
      {
        legalNameNormalized: 'muster autovermietung',
        domainNormalized: null,
        phoneE164Normalized: null,
        vatIdNormalized: null,
        taxIdNormalized: null,
        addressNormalized: null,
      },
      { companyName: 'Muster Autovermietung GmbH' },
    );
    expect(
      clauses.some(
        (c) =>
          'companyName' in c &&
          (c as { companyName: Prisma.StringFilter }).companyName?.contains === 'autovermietung',
      ),
    ).toBe(true);
  });

  it('applyPrefetchTruncationFailClosed upgrades NO_MATCH and UNIQUE when truncated', () => {
    const base = {
      outcome: 'NO_MATCH' as const,
      checkId: 'c',
      normalized: {} as never,
      candidates: [] as never[],
      prefetchTruncated: false,
    };
    expect(applyPrefetchTruncationFailClosed(base, true).outcome).toBe('MATCH_AMBIGUOUS');
    expect(applyPrefetchTruncationFailClosed(base, true).prefetchTruncated).toBe(true);
    expect(
      applyPrefetchTruncationFailClosed({ ...base, outcome: 'MATCH_UNIQUE' }, true).outcome,
    ).toBe('MATCH_AMBIGUOUS');
    expect(applyPrefetchTruncationFailClosed(base, false).outcome).toBe('NO_MATCH');
  });
});