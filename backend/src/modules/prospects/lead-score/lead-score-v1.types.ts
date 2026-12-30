import type {
  ProspectBookingAccessibility,
  ProspectBookingVerificationStatus,
  ProspectFleetEvidenceConfidence,
  ProspectQualificationRequirement,
  ProspectSynqdrivePotentialBand,
  ProspectWebsiteOperationalStatus,
  ProspectYesNoUnknown,
} from '@prisma/client';
import type { LEAD_SCORE_V1_VERSION } from './lead-score-v1.constants';

export type LeadScoreV1EngagementSignals = {
  /** Logged CRM activities in the last 90 days (U-P6-008 will populate from `ProspectActivity`). */
  activityCountLast90Days: number;
  /** Most recent activity timestamp, if any. */
  lastActivityAt?: Date | null;
  /** CRM `lastContactedAt` — does not affect economic component. */
  lastContactedAt?: Date | null;
};

export type LeadScoreV1Input = {
  synqdrivePotentialBand?: ProspectSynqdrivePotentialBand | null;
  qualificationRequirement?: ProspectQualificationRequirement | null;
  fleetCountExact?: number | null;
  fleetCountEstimate?: number | null;
  fleetCountLowerBound?: number | null;
  fleetCountUpperBound?: number | null;
  classifiedAdsCount?: number | null;
  advertisedVehiclesCount?: number | null;
  fleetEvidenceConfidence?: ProspectFleetEvidenceConfidence | null;
  websiteExists?: ProspectYesNoUnknown | null;
  websiteOperationalStatus?: ProspectWebsiteOperationalStatus | null;
  bookingCapabilityObserved?: ProspectYesNoUnknown | null;
  bookingAccessibility?: ProspectBookingAccessibility | null;
  bookingVerificationStatus?: ProspectBookingVerificationStatus | null;
  companyLegalNamePresent: boolean;
  companyTradeNamePresent: boolean;
  primaryLocationAddressPresent: boolean;
  primaryContactChannelPresent: boolean;
  fleetBandOrCountPresent: boolean;
  digitalPresenceRowPresent: boolean;
  researchSourceUrlCount: number;
  admittedSnapshotAgeDays?: number | null;
  engagement: LeadScoreV1EngagementSignals;
};

export type LeadScoreV1Explainability = {
  version: typeof LEAD_SCORE_V1_VERSION;
  economic: {
    bandBase: number;
    fleetRaw: number;
    fleetWeighted: number;
    legalCapApplied: boolean;
  };
  digital: { website: number; booking: number };
  completeness: { present: number; total: number };
  marketPlausibility: { consistencyRatio: number; points: number };
  engagement: { activityPoints: number; recencyPoints: number };
  researchConfidence: {
    fieldCoverage: number;
    evidenceConfidence: number;
    sourceUrls: number;
    snapshotFreshness: number;
  };
};

export type LeadScoreV1Result = {
  version: typeof LEAD_SCORE_V1_VERSION;
  economic: number;
  digital: number;
  completeness: number;
  marketPlausibility: number;
  engagement: number;
  leadScore: number;
  researchConfidenceScore: number;
  explainability: LeadScoreV1Explainability;
};