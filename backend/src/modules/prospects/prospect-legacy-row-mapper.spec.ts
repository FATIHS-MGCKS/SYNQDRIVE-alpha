import { BusinessType, Prospect, ProspectStatus, ProspectPriority } from '@prisma/client';
import { mapLegacyProspectRowToCanonicalV1 } from './prospect-legacy-row-mapper';

function legacyProspect(overrides: Partial<Prospect> = {}): Prospect {
  const now = new Date('2026-01-15T10:00:00.000Z');
  return {
    id: '11111111-1111-1111-1111-111111111111',
    companyName: 'Demo Rentals GmbH',
    businessType: BusinessType.RENTAL,
    website: 'https://www.demo-rentals.example',
    phone: '+49 30 12345',
    email: 'Info@Demo.example',
    contactName: 'Alex Demo',
    city: 'Berlin',
    country: 'de',
    fleetSizeEstimate: 42,
    status: ProspectStatus.NEW,
    priority: ProspectPriority.MEDIUM,
    notes: 'Legacy CRM note',
    lastContactedAt: null,
    convertedOrgId: null,
    lockVersion: 0,
    exportRecordRef: null,
    externalResearchNamespace: null,
    externalResearchId: null,
    assignedToUserId: null,
    currentAdmittedSnapshotId: null,
    internalAcquisitionNotes: null,
    createdByUserId: null,
    updatedByUserId: null,
    legacyCanonicalBackfilledAt: null,
    archivedAt: null,
    archivedByUserId: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

describe('mapLegacyProspectRowToCanonicalV1', () => {
  it('maps legacy flat columns to CSV row_payload and typed projections', () => {
    const plan = mapLegacyProspectRowToCanonicalV1(legacyProspect());

    expect(plan.exportRecordRef).toBe(
      'prs-exp-legacy:11111111-1111-1111-1111-111111111111',
    );
    expect(plan.externalResearchNamespace).toBe('synqdrive.legacy.v1');
    expect(plan.rowPayload.company_name).toBe('Demo Rentals GmbH');
    expect(plan.rowPayload.business_type).toBe('RENTAL');
    expect(plan.rowPayload.country).toBe('DE');
    expect(plan.rowPayload.fleet_count_estimate).toBe(42);
    expect(plan.rowPayload.website_exists).toBe('yes');
    expect(plan.contentSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(plan.companyIdentity.domainNormalized).toBe('demo-rentals.example');
    expect(plan.companyIdentity.emailNormalized).toBe('info@demo.example');
    expect(plan.primaryLocation?.city).toBe('Berlin');
    expect(plan.primaryContact?.contactName).toBe('Alex Demo');
    expect(plan.internalAcquisitionNotes).toBe('Legacy CRM note');
    expect(plan.snapshot.admissionSource).toBe('LEGACY_BACKFILL');
  });

  it('preserves existing durable identity fields when already set', () => {
    const plan = mapLegacyProspectRowToCanonicalV1(
      legacyProspect({
        exportRecordRef: 'prs-exp-existing',
        externalResearchNamespace: 'vendor.batch',
        externalResearchId: 'row-9',
      }),
    );
    expect(plan.exportRecordRef).toBe('prs-exp-existing');
    expect(plan.rowPayload.external_research_namespace).toBe('vendor.batch');
    expect(plan.rowPayload.external_research_id).toBe('row-9');
  });
});