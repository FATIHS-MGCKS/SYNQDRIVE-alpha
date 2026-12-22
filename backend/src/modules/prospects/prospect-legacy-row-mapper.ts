import { createHash } from 'node:crypto';
import {
  BusinessType,
  Prospect,
  ProspectFleetEvidenceConfidence,
  ProspectResearchAdmissionSource,
  ProspectResearchSnapshotStatus,
  ProspectYesNoUnknown,
} from '@prisma/client';

/** Matches [`research-schema.v1.json`](../../../architecture/prospects/fixtures/research-schema.v1.json). */
export const PRS_RESEARCH_CSV_CONTRACT_VERSION = '1.1.0-draft';

export const PRS_LEGACY_EXTERNAL_RESEARCH_NAMESPACE = 'synqdrive.legacy.v1';

export type ProspectLegacyCsvRowPayloadV1 = Record<string, string | number | null>;

export type ProspectLegacyCanonicalProjectionV1 = {
  exportRecordRef: string;
  externalResearchNamespace: string;
  externalResearchId: string;
  internalAcquisitionNotes: string | null;
  rowPayload: ProspectLegacyCsvRowPayloadV1;
  contentSha256: string;
  companyIdentity: {
    brandName: string | null;
    businessCategory: string | null;
    legalNameNormalized: string | null;
    domainNormalized: string | null;
    phoneNormalized: string | null;
    emailNormalized: string | null;
  };
  primaryLocation: {
    isPrimary: true;
    city: string | null;
    country: string | null;
    geocodeSource: null;
  } | null;
  primaryContact: {
    isPrimary: true;
    contactName: string | null;
    email: string | null;
    phone: string | null;
    emailNormalized: string | null;
    phoneNormalized: string | null;
  } | null;
  digitalPresence: {
    websiteUrl: string | null;
    websiteExists: ProspectYesNoUnknown | null;
    websiteOperationalStatus: null;
  } | null;
  fleetProfile: {
    fleetCountEstimate: number | null;
    fleetEvidenceConfidence: ProspectFleetEvidenceConfidence | null;
    researchNotes: null;
  } | null;
  snapshot: {
    sequenceNumber: 1;
    contractVersion: typeof PRS_RESEARCH_CSV_CONTRACT_VERSION;
    admissionSource: typeof ProspectResearchAdmissionSource.LEGACY_BACKFILL;
    status: typeof ProspectResearchSnapshotStatus.ADMITTED;
    researchedAt: Date | null;
  };
};

function normalizeEmail(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  return value.trim().toLowerCase();
}

function normalizePhone(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  return value.trim().replace(/\s+/g, ' ');
}

function normalizeDomainFromWebsite(website: string | null | undefined): string | null {
  if (!website?.trim()) return null;
  try {
    const withScheme = /^https?:\/\//i.test(website) ? website : `https://${website}`;
    const host = new URL(withScheme).hostname.toLowerCase();
    return host.replace(/^www\./, '') || null;
  } catch {
    return null;
  }
}

function normalizeCountryIso2(country: string | null | undefined): string | null {
  if (!country?.trim()) return null;
  const trimmed = country.trim();
  if (/^[A-Za-z]{2}$/.test(trimmed)) return trimmed.toUpperCase();
  return null;
}

function businessTypeToCsv(businessType: BusinessType): string {
  return businessType;
}

function websiteExistsFromUrl(website: string | null | undefined): 'yes' | 'no' | 'unknown' {
  return website?.trim() ? 'yes' : 'unknown';
}

function hashRowPayload(payload: ProspectLegacyCsvRowPayloadV1): string {
  const canonical = JSON.stringify(payload, Object.keys(payload).sort());
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

/** Maps a legacy flat `prospects` row to M2 canonical projections (idempotent inputs). */
export function mapLegacyProspectRowToCanonicalV1(
  prospect: Prospect,
): ProspectLegacyCanonicalProjectionV1 {
  const exportRecordRef =
    prospect.exportRecordRef ?? `prs-exp-legacy:${prospect.id}`;
  const externalResearchNamespace =
    prospect.externalResearchNamespace ?? PRS_LEGACY_EXTERNAL_RESEARCH_NAMESPACE;
  const externalResearchId = prospect.externalResearchId ?? prospect.id;

  const countryIso2 = normalizeCountryIso2(prospect.country);
  const emailNorm = normalizeEmail(prospect.email);
  const phoneNorm = normalizePhone(prospect.phone);
  const domainNorm = normalizeDomainFromWebsite(prospect.website);

  const rowPayload: ProspectLegacyCsvRowPayloadV1 = {
    external_research_namespace: externalResearchNamespace,
    external_research_id: externalResearchId,
    export_record_ref: exportRecordRef,
    company_name: prospect.companyName,
    brand_name: prospect.companyName,
    business_type: businessTypeToCsv(prospect.businessType),
    business_category: null,
    contact_name: prospect.contactName ?? null,
    email: prospect.email ?? null,
    phone: prospect.phone ?? null,
    street: null,
    postal_code: null,
    city: prospect.city ?? null,
    state_region: null,
    country: countryIso2,
    website_url: prospect.website ?? null,
    instagram_url: null,
    facebook_url: null,
    fleet_count_exact: null,
    fleet_count_estimate: prospect.fleetSizeEstimate ?? null,
    fleet_count_lower_bound: null,
    fleet_count_upper_bound: null,
    fleet_count_range_verbatim: null,
    vehicle_classes_count: null,
    classified_ads_count: null,
    advertised_vehicles_count: null,
    fleet_evidence_confidence: prospect.fleetSizeEstimate != null ? 'ESTIMATED' : 'UNKNOWN',
    fleet_observation_verbatim: null,
    website_exists: websiteExistsFromUrl(prospect.website),
    website_operational_status: 'UNKNOWN',
    website_observation_verbatim: null,
    booking_capability_observed: 'unknown',
    booking_accessibility: 'UNKNOWN',
    booking_verification_status: 'UNKNOWN',
    booking_observation_verbatim: null,
    external_booking_platform: null,
    booking_system: null,
    synqdrive_potential_band: 'UNKNOWN',
    synqdrive_potential_verbatim: null,
    qualification_requirement: 'NONE',
    compliance_restriction_notes: null,
    research_notes: null,
    source_url_1: null,
    source_url_2: null,
    source_url_3: null,
    researched_at: prospect.createdAt.toISOString().slice(0, 10),
  };

  const contentSha256 = hashRowPayload(rowPayload);

  const hasLocation = Boolean(prospect.city?.trim() || countryIso2);
  const hasContact = Boolean(
    prospect.contactName?.trim() || prospect.email?.trim() || prospect.phone?.trim(),
  );
  const hasWebsite = Boolean(prospect.website?.trim());
  const hasFleet = prospect.fleetSizeEstimate != null;

  return {
    exportRecordRef,
    externalResearchNamespace,
    externalResearchId,
    internalAcquisitionNotes: prospect.internalAcquisitionNotes ?? prospect.notes ?? null,
    rowPayload,
    contentSha256,
    companyIdentity: {
      brandName: prospect.companyName,
      businessCategory: null,
      legalNameNormalized: prospect.companyName.trim().toLowerCase() || null,
      domainNormalized: domainNorm,
      phoneNormalized: phoneNorm,
      emailNormalized: emailNorm,
    },
    primaryLocation: hasLocation
      ? {
          isPrimary: true,
          city: prospect.city?.trim() || null,
          country: countryIso2,
          geocodeSource: null,
        }
      : null,
    primaryContact: hasContact
      ? {
          isPrimary: true,
          contactName: prospect.contactName?.trim() || null,
          email: prospect.email?.trim() || null,
          phone: prospect.phone?.trim() || null,
          emailNormalized: emailNorm,
          phoneNormalized: phoneNorm,
        }
      : null,
    digitalPresence: hasWebsite
      ? {
          websiteUrl: prospect.website?.trim() || null,
          websiteExists: ProspectYesNoUnknown.YES,
          websiteOperationalStatus: null,
        }
      : null,
    fleetProfile: hasFleet
      ? {
          fleetCountEstimate: prospect.fleetSizeEstimate,
          fleetEvidenceConfidence: ProspectFleetEvidenceConfidence.ESTIMATED,
          researchNotes: null,
        }
      : null,
    snapshot: {
      sequenceNumber: 1,
      contractVersion: PRS_RESEARCH_CSV_CONTRACT_VERSION,
      admissionSource: ProspectResearchAdmissionSource.LEGACY_BACKFILL,
      status: ProspectResearchSnapshotStatus.ADMITTED,
      researchedAt: prospect.createdAt,
    },
  };
}