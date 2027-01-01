import {
  normalizeProspectLegalName,
  normalizeProspectPhoneE164,
  normalizeProspectRegistrableDomain,
  normalizeProspectVatId,
  normalizeProspectAddressKey,
} from '@modules/prospects/prospects-entity-resolution-normalize';
import {
  normalizeOrganizationAddressKey,
  normalizeOrganizationLegalName,
  normalizeOrganizationPhoneE164,
  normalizeOrganizationRegistrableDomain,
  normalizeOrganizationVatId,
} from './organizations-entity-resolution-normalize';

/** Golden vectors shared with prospects import engine — organizations helpers must stay aligned. */
const GOLDEN_LEGAL_NAMES: Array<{ input: string; expected: string }> = [
  { input: '  Muster Autovermietung GmbH  ', expected: 'muster autovermietung' },
  { input: 'Demo AG', expected: 'demo' },
  { input: 'Acme Holdings Ltd.', expected: 'acme holdings' },
];

const GOLDEN_DOMAINS: Array<{ input: string; expected: string }> = [
  { input: 'https://www.rentals.example/shop', expected: 'rentals.example' },
  { input: 'shop.brand.co.uk', expected: 'brand.co.uk' },
];

const GOLDEN_VAT: Array<{ input: string; expected: string }> = [
  { input: 'de 123 456 789', expected: 'DE123456789' },
];

const GOLDEN_PHONES: Array<{ input: string; country: string; expected: string }> = [
  { input: '030 1234567', country: 'DE', expected: '+49301234567' },
  { input: '+43 1 234567', country: 'AT', expected: '+431234567' },
];

const GOLDEN_ADDRESSES: Array<{
  input: { street?: string; postalCode?: string; city?: string; country?: string };
  expected: string;
}> = [
  {
    input: { street: 'Hauptstr 1', postalCode: '10115', city: 'Berlin', country: 'de' },
    expected: 'hauptstr 1|10115|berlin|de',
  },
];

describe('organizations entity normalization — golden parity vs prospects', () => {
  it('legal name vectors', () => {
    for (const { input, expected } of GOLDEN_LEGAL_NAMES) {
      expect(normalizeOrganizationLegalName(input)).toBe(normalizeProspectLegalName(input));
      expect(normalizeOrganizationLegalName(input)).toBe(expected);
    }
  });

  it('registrable domain vectors', () => {
    for (const { input, expected } of GOLDEN_DOMAINS) {
      expect(normalizeOrganizationRegistrableDomain(input)).toBe(
        normalizeProspectRegistrableDomain(input),
      );
      expect(normalizeOrganizationRegistrableDomain(input)).toBe(expected);
    }
  });

  it('VAT vectors', () => {
    for (const { input, expected } of GOLDEN_VAT) {
      expect(normalizeOrganizationVatId(input)).toBe(normalizeProspectVatId(input));
      expect(normalizeOrganizationVatId(input)).toBe(expected);
    }
  });

  it('phone E.164 vectors', () => {
    for (const { input, country, expected } of GOLDEN_PHONES) {
      expect(normalizeOrganizationPhoneE164(input, country)).toBe(
        normalizeProspectPhoneE164(input, country),
      );
      expect(normalizeOrganizationPhoneE164(input, country)).toBe(expected);
    }
  });

  it('address key vectors', () => {
    for (const { input, expected } of GOLDEN_ADDRESSES) {
      expect(normalizeOrganizationAddressKey(input)).toBe(normalizeProspectAddressKey(input));
      expect(normalizeOrganizationAddressKey(input)).toBe(expected);
    }
  });
});