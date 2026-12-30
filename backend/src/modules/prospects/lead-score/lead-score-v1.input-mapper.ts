import type {
  Prospect,
  ProspectCompanyIdentity,
  ProspectContact,
  ProspectDigitalPresence,
  ProspectFleetProfile,
  ProspectLocation,
  ProspectResearchSnapshot,
  ProspectResearchSource,
} from '@prisma/client';
import type { LeadScoreV1EngagementSignals, LeadScoreV1Input } from './lead-score-v1.types';

export type ProspectLeadScoreAggregate = Prospect & {
  companyIdentity?: ProspectCompanyIdentity | null;
  locations?: ProspectLocation[];
  contacts?: ProspectContact[];
  digitalPresence?: ProspectDigitalPresence | null;
  fleetProfile?: ProspectFleetProfile | null;
  currentAdmittedSnapshot?: (ProspectResearchSnapshot & { sources?: ProspectResearchSource[] }) | null;
};

function primaryLocation(
  locations: ProspectLocation[] | undefined,
): ProspectLocation | undefined {
  if (!locations?.length) return undefined;
  return locations.find((l) => l.isPrimary) ?? locations[0];
}

function primaryContact(contacts: ProspectContact[] | undefined): ProspectContact | undefined {
  if (!contacts?.length) return undefined;
  return contacts.find((c) => c.isPrimary) ?? contacts[0];
}

function locationAddressPresent(loc: ProspectLocation | undefined): boolean {
  if (!loc) return false;
  return Boolean(
    (loc.street && loc.street.trim()) ||
      (loc.city && loc.city.trim()) ||
      (loc.postalCode && loc.postalCode.trim()),
  );
}

function contactChannelPresent(contact: ProspectContact | undefined): boolean {
  if (!contact) return false;
  return Boolean(
    (contact.email && contact.email.trim()) || (contact.phone && contact.phone.trim()),
  );
}

export function mapProspectToLeadScoreV1Input(
  row: ProspectLeadScoreAggregate,
  engagement: LeadScoreV1EngagementSignals,
  now: Date = new Date(),
): LeadScoreV1Input {
  const fleet = row.fleetProfile;
  const digital = row.digitalPresence;
  const identity = row.companyIdentity;
  const loc = primaryLocation(row.locations);
  const contact = primaryContact(row.contacts);
  const snapshot = row.currentAdmittedSnapshot;
  const admittedAt = snapshot?.admittedAt ?? snapshot?.createdAt ?? null;
  const admittedSnapshotAgeDays =
    admittedAt != null
      ? (now.getTime() - admittedAt.getTime()) / (1000 * 60 * 60 * 24)
      : null;

  const fleetBandOrCountPresent = Boolean(
    fleet?.synqdrivePotentialBand != null ||
      fleet?.fleetCountExact != null ||
      fleet?.fleetCountEstimate != null ||
      fleet?.fleetCountLowerBound != null ||
      fleet?.fleetCountUpperBound != null,
  );

  return {
    synqdrivePotentialBand: fleet?.synqdrivePotentialBand ?? null,
    qualificationRequirement: fleet?.qualificationRequirement ?? null,
    fleetCountExact: fleet?.fleetCountExact ?? null,
    fleetCountEstimate: fleet?.fleetCountEstimate ?? null,
    fleetCountLowerBound: fleet?.fleetCountLowerBound ?? null,
    fleetCountUpperBound: fleet?.fleetCountUpperBound ?? null,
    classifiedAdsCount: fleet?.classifiedAdsCount ?? null,
    advertisedVehiclesCount: fleet?.advertisedVehiclesCount ?? null,
    fleetEvidenceConfidence: fleet?.fleetEvidenceConfidence ?? null,
    websiteExists: digital?.websiteExists ?? null,
    websiteOperationalStatus: digital?.websiteOperationalStatus ?? null,
    bookingCapabilityObserved: digital?.bookingCapabilityObserved ?? null,
    bookingAccessibility: digital?.bookingAccessibility ?? null,
    bookingVerificationStatus: digital?.bookingVerificationStatus ?? null,
    companyLegalNamePresent: Boolean(identity?.legalNameNormalized?.trim()),
    companyTradeNamePresent: Boolean(identity?.brandName?.trim() || row.companyName?.trim()),
    primaryLocationAddressPresent: locationAddressPresent(loc),
    primaryContactChannelPresent: contactChannelPresent(contact),
    fleetBandOrCountPresent,
    digitalPresenceRowPresent: digital != null,
    researchSourceUrlCount: snapshot?.sources?.length ?? 0,
    admittedSnapshotAgeDays,
    engagement,
  };
}