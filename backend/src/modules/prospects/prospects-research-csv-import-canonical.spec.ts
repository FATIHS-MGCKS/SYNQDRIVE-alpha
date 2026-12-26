import { normalizeProspectCountryIso2 } from './prospect-projection-normalize';
import { normalizeProspectPhoneE164 } from './prospects-entity-resolution-normalize';
import { buildResearchCsvAdmissionPlan } from './prospects-research-csv-import-canonical';

describe('buildResearchCsvAdmissionPlan — phone E.164 alignment', () => {
  it('stores E.164 in companyIdentity.phoneNormalized for local-format DE numbers', () => {
    const country = normalizeProspectCountryIso2('DE');
    const plan = buildResearchCsvAdmissionPlan({
      company_name: 'Acme GmbH',
      business_type: 'RENTAL',
      phone: '030 1234567',
      country,
    });
    expect(plan.companyIdentity.phoneNormalized).toBe(
      normalizeProspectPhoneE164('030 1234567', country),
    );
    expect(plan.companyIdentity.phoneNormalized).toBe('+49301234567');
  });
});