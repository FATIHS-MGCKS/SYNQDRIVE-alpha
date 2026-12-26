import { createHash, randomUUID } from 'node:crypto';
import {
  BusinessType,
  ProspectFleetEvidenceConfidence,
  ProspectResearchAdmissionSource,
  ProspectResearchSnapshotStatus,
  ProspectWebsiteOperationalStatus,
  ProspectYesNoUnknown,
  type Prisma,
} from '@prisma/client';
import { PRS_RESEARCH_CSV_CONTRACT_VERSION, type ProspectLegacyCsvRowPayloadV1 } from './prospect-legacy-row-mapper';
import {
  normalizeProspectCountryIso2,
  normalizeProspectEmail,
} from './prospect-projection-normalize';
import {
  normalizeProspectEntitySignals,
  normalizeProspectPhoneE164,
  prospectEntityResolutionRawFromResearchRow,
} from './prospects-entity-resolution-normalize';

function strField(row: Record<string, unknown>, key: string): string | null {
  const v = row[key];
  if (typeof v === 'string' && v.trim()) return v.trim();
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return null;
}

function intField(row: Record<string, unknown>, key: string): number | null {
  const v = row[key];
  if (typeof v === 'number' && Number.isFinite(v)) return Math.trunc(v);
  if (typeof v === 'string' && v.trim()) {
    const n = Number(v);
    return Number.isFinite(n) ? Math.trunc(n) : null;
  }
  return null;
}

function parseBusinessType(raw: string | null): BusinessType {
  if (raw && Object.values(BusinessType).includes(raw as BusinessType)) {
    return raw as BusinessType;
  }
  return BusinessType.OTHER;
}

function parseYesNoUnknown(raw: string | null): ProspectYesNoUnknown | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  if (key === 'yes') return ProspectYesNoUnknown.YES;
  if (key === 'no') return ProspectYesNoUnknown.NO;
  if (key === 'unknown') return ProspectYesNoUnknown.UNKNOWN;
  return null;
}

function parseWebsiteOperationalStatus(
  raw: string | null,
): ProspectWebsiteOperationalStatus | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase().replace(/\s+/g, '_');
  if (
    Object.values(ProspectWebsiteOperationalStatus).includes(
      upper as ProspectWebsiteOperationalStatus,
    )
  ) {
    return upper as ProspectWebsiteOperationalStatus;
  }
  return ProspectWebsiteOperationalStatus.UNKNOWN;
}

function parseFleetConfidence(raw: string | null): ProspectFleetEvidenceConfidence | null {
  if (!raw) return null;
  const upper = raw.trim().toUpperCase().replace(/\s+/g, '_');
  if (Object.values(ProspectFleetEvidenceConfidence).includes(upper as ProspectFleetEvidenceConfidence)) {
    return upper as ProspectFleetEvidenceConfidence;
  }
  return ProspectFleetEvidenceConfidence.UNKNOWN;
}

function hashRowPayload(payload: ProspectLegacyCsvRowPayloadV1): string {
  const canonical = JSON.stringify(payload, Object.keys(payload).sort());
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

/** Build row payload record with string cells for snapshot storage. */
function rowToSnapshotPayload(row: Record<string, unknown>): ProspectLegacyCsvRowPayloadV1 {
  const out: Record<string, string | number | null> = {};
  for (const [key, value] of Object.entries(row)) {
    if (value === null || value === undefined) {
      out[key] = null;
    } else if (typeof value === 'number') {
      out[key] = value;
    } else {
      out[key] = String(value);
    }
  }
  return out as ProspectLegacyCsvRowPayloadV1;
}

export type ResearchCsvAdmissionPlan = {
  exportRecordRef: string;
  externalResearchNamespace: string | null;
  externalResearchId: string | null;
  flatProspect: Omit<Prisma.ProspectCreateInput, 'id'>;
  companyIdentity: Prisma.ProspectCompanyIdentityCreateWithoutProspectInput;
  primaryLocation: Prisma.ProspectLocationCreateWithoutProspectInput | null;
  primaryContact: Prisma.ProspectContactCreateWithoutProspectInput | null;
  digitalPresence: Prisma.ProspectDigitalPresenceCreateWithoutProspectInput | null;
  fleetProfile: Prisma.ProspectFleetProfileCreateWithoutProspectInput | null;
  snapshot: {
    contractVersion: string;
    admissionSource: ProspectResearchAdmissionSource;
    status: ProspectResearchSnapshotStatus;
    researchedAt: Date | null;
    rowPayload: ProspectLegacyCsvRowPayloadV1;
    contentSha256: string;
  };
  resolutionSignals: ReturnType<typeof normalizeProspectEntitySignals>;
};

export function buildResearchCsvAdmissionPlan(
  normalizedRow: Record<string, unknown>,
): ResearchCsvAdmissionPlan {
  const companyName = strField(normalizedRow, 'company_name') ?? 'Unknown company';
  const businessType = parseBusinessType(strField(normalizedRow, 'business_type'));
  const website = strField(normalizedRow, 'website_url');
  const phone = strField(normalizedRow, 'phone');
  const email = strField(normalizedRow, 'email');
  const contactName = strField(normalizedRow, 'contact_name');
  const city = strField(normalizedRow, 'city');
  const country = normalizeProspectCountryIso2(strField(normalizedRow, 'country'));
  const fleetEstimate = intField(normalizedRow, 'fleet_count_estimate');
  const notes = strField(normalizedRow, 'research_notes');

  const exportRecordRef =
    strField(normalizedRow, 'export_record_ref') ?? `prs-exp-import:${randomUUID()}`;
  const externalResearchNamespace = strField(normalizedRow, 'external_research_namespace');
  const externalResearchId = strField(normalizedRow, 'external_research_id');

  const rowPayload = rowToSnapshotPayload(normalizedRow);
  const contentSha256 = hashRowPayload(rowPayload);

  const rawResolution = prospectEntityResolutionRawFromResearchRow(normalizedRow);
  const resolutionSignals = normalizeProspectEntitySignals(rawResolution);

  const emailNorm = normalizeProspectEmail(email);
  const phoneE164Norm = normalizeProspectPhoneE164(phone, country);

  const hasLocation = Boolean(city || country);
  const hasContact = Boolean(contactName || email || phone);
  const hasWebsite = Boolean(website?.trim());
  const hasFleet = fleetEstimate != null;

  return {
    exportRecordRef,
    externalResearchNamespace,
    externalResearchId,
    flatProspect: {
      companyName,
      businessType,
      website,
      phone,
      email,
      contactName,
      city,
      country,
      fleetSizeEstimate: fleetEstimate,
      notes,
      exportRecordRef,
      externalResearchNamespace,
      externalResearchId,
    },
    companyIdentity: {
      brandName: strField(normalizedRow, 'brand_name') ?? companyName,
      businessCategory: strField(normalizedRow, 'business_category'),
      legalNameNormalized: resolutionSignals.legalNameNormalized,
      domainNormalized: resolutionSignals.domainNormalized,
      phoneNormalized: phoneE164Norm,
      emailNormalized: emailNorm,
      vatIdNormalized: resolutionSignals.vatIdNormalized,
    },
    primaryLocation: hasLocation
      ? {
          isPrimary: true,
          street: strField(normalizedRow, 'street'),
          postalCode: strField(normalizedRow, 'postal_code'),
          city,
          stateRegion: strField(normalizedRow, 'state_region'),
          country,
        }
      : null,
    primaryContact: hasContact
      ? {
          isPrimary: true,
          contactName,
          email,
          phone,
          emailNormalized: emailNorm,
          phoneNormalized: phoneE164Norm,
        }
      : null,
    digitalPresence: hasWebsite
      ? {
          websiteUrl: website,
          websiteExists: parseYesNoUnknown(strField(normalizedRow, 'website_exists')),
          websiteOperationalStatus: parseWebsiteOperationalStatus(
            strField(normalizedRow, 'website_operational_status'),
          ),
        }
      : null,
    fleetProfile: hasFleet
      ? {
          fleetCountEstimate: fleetEstimate,
          fleetEvidenceConfidence:
            parseFleetConfidence(strField(normalizedRow, 'fleet_evidence_confidence')) ??
            ProspectFleetEvidenceConfidence.UNKNOWN,
          researchNotes: notes,
        }
      : null,
    snapshot: {
      contractVersion: PRS_RESEARCH_CSV_CONTRACT_VERSION,
      admissionSource: ProspectResearchAdmissionSource.IMPORT,
      status: ProspectResearchSnapshotStatus.ADMITTED,
      researchedAt: strField(normalizedRow, 'researched_at')
        ? new Date(strField(normalizedRow, 'researched_at')!)
        : null,
      rowPayload,
      contentSha256,
    },
    resolutionSignals,
  };
}