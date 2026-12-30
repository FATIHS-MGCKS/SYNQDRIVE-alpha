import {
  ProspectQualificationRequirement,
  ProspectSynqdrivePotentialBand,
} from '@prisma/client';
import {
  LEAD_SCORE_V1_BAND_BASE_POINTS,
  LEAD_SCORE_V1_COMPONENT_MAX,
  LEAD_SCORE_V1_ECONOMIC_LEGAL_CAP,
  LEAD_SCORE_V1_FLEET_CONFIDENCE_WEIGHT,
  LEAD_SCORE_V1_TOTAL_MAX,
  LEAD_SCORE_V1_VERSION,
} from './lead-score-v1.constants';
import type { LeadScoreV1Input, LeadScoreV1Result } from './lead-score-v1.types';

function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function isLegalEconomicCap(input: LeadScoreV1Input): boolean {
  const band = input.synqdrivePotentialBand;
  if (
    band === ProspectSynqdrivePotentialBand.QUALIFICATION_REQUIRED ||
    band === ProspectSynqdrivePotentialBand.LEGAL_REVIEW_REQUIRED ||
    band === ProspectSynqdrivePotentialBand.LEGAL_AND_QUALIFICATION
  ) {
    return true;
  }
  const qual = input.qualificationRequirement;
  return (
    qual != null &&
    qual !== ProspectQualificationRequirement.NONE
  );
}

function resolveFleetRaw(input: LeadScoreV1Input): number {
  if (typeof input.fleetCountExact === 'number' && input.fleetCountExact > 0) {
    return input.fleetCountExact;
  }
  if (typeof input.fleetCountEstimate === 'number' && input.fleetCountEstimate > 0) {
    return input.fleetCountEstimate;
  }
  const lo = input.fleetCountLowerBound;
  const hi = input.fleetCountUpperBound;
  if (typeof lo === 'number' && typeof hi === 'number' && lo >= 0 && hi >= lo) {
    return Math.round((lo + hi) / 2);
  }
  if (typeof lo === 'number' && lo > 0) return lo;
  if (typeof hi === 'number' && hi > 0) return hi;
  return 0;
}

function fleetPointsFromRaw(raw: number, confidenceKey: string | undefined): number {
  if (raw <= 0) return 0;
  const weight = LEAD_SCORE_V1_FLEET_CONFIDENCE_WEIGHT[confidenceKey ?? 'UNKNOWN'] ?? 0.5;
  const tier = Math.min(20, Math.floor(raw / 4));
  return clampInt(tier * weight, 0, 20);
}

function scoreEconomic(input: LeadScoreV1Input): {
  points: number;
  bandBase: number;
  fleetRaw: number;
  fleetWeighted: number;
  legalCapApplied: boolean;
} {
  const bandKey = input.synqdrivePotentialBand ?? 'UNKNOWN';
  const bandBase = LEAD_SCORE_V1_BAND_BASE_POINTS[bandKey] ?? LEAD_SCORE_V1_BAND_BASE_POINTS.UNKNOWN;
  const fleetRaw = resolveFleetRaw(input);
  const fleetWeighted = fleetPointsFromRaw(fleetRaw, input.fleetEvidenceConfidence ?? undefined);
  let points = clampInt(bandBase + fleetWeighted, 0, LEAD_SCORE_V1_COMPONENT_MAX.economic);
  const legalCapApplied = isLegalEconomicCap(input);
  if (legalCapApplied) {
    points = Math.min(points, LEAD_SCORE_V1_ECONOMIC_LEGAL_CAP);
  }
  return { points, bandBase, fleetRaw, fleetWeighted, legalCapApplied };
}

function scoreWebsiteDigital(input: LeadScoreV1Input): number {
  if (input.websiteExists === 'NO') return 0;
  switch (input.websiteOperationalStatus) {
    case 'ACCESSIBLE':
      return 12;
    case 'UNDER_CONSTRUCTION':
      return 8;
    case 'MAINTENANCE':
      return 6;
    case 'INACCESSIBLE':
      return 3;
    case 'UNKNOWN':
    default:
      return input.websiteExists === 'YES' ? 5 : 2;
  }
}

function scoreBookingDigital(input: LeadScoreV1Input): number {
  if (input.bookingCapabilityObserved === 'NO') return 0;
  switch (input.bookingVerificationStatus) {
    case 'VERIFIED':
      return 8;
    case 'NOT_VERIFIED':
      return 5;
    case 'UNKNOWN':
    default:
      return input.bookingCapabilityObserved === 'YES' ? 3 : 0;
  }
}

function scoreDigital(input: LeadScoreV1Input): { points: number; website: number; booking: number } {
  const website = scoreWebsiteDigital(input);
  const booking = scoreBookingDigital(input);
  const points = clampInt(website + booking, 0, LEAD_SCORE_V1_COMPONENT_MAX.digital);
  return { points, website, booking };
}

function scoreCompleteness(input: LeadScoreV1Input): { points: number; present: number; total: number } {
  const checks = [
    input.companyLegalNamePresent,
    input.companyTradeNamePresent,
    input.primaryLocationAddressPresent,
    input.primaryContactChannelPresent,
    input.fleetBandOrCountPresent,
    input.digitalPresenceRowPresent,
    input.synqdrivePotentialBand != null,
    input.fleetEvidenceConfidence != null,
    input.websiteOperationalStatus != null,
    input.bookingVerificationStatus != null,
    input.researchSourceUrlCount > 0,
    input.classifiedAdsCount != null,
    input.fleetCountExact != null || input.fleetCountEstimate != null,
    input.fleetCountLowerBound != null || input.fleetCountUpperBound != null,
    input.advertisedVehiclesCount != null,
  ];
  const present = checks.filter(Boolean).length;
  const total = checks.length;
  const points = clampInt((present / total) * LEAD_SCORE_V1_COMPONENT_MAX.completeness, 0, LEAD_SCORE_V1_COMPONENT_MAX.completeness);
  return { points, present, total };
}

function scoreMarketPlausibility(input: LeadScoreV1Input): {
  points: number;
  consistencyRatio: number;
} {
  const fleet = resolveFleetRaw(input);
  const ads =
    typeof input.classifiedAdsCount === 'number'
      ? input.classifiedAdsCount
      : typeof input.advertisedVehiclesCount === 'number'
        ? input.advertisedVehiclesCount
        : null;

  if (fleet <= 0 && (ads == null || ads <= 0)) {
    return { points: clampInt(LEAD_SCORE_V1_COMPONENT_MAX.marketPlausibility / 2, 0, LEAD_SCORE_V1_COMPONENT_MAX.marketPlausibility), consistencyRatio: 0.5 };
  }
  if (fleet <= 0 || ads == null || ads < 0) {
    return { points: 4, consistencyRatio: 0.25 };
  }

  const hi =
    typeof input.fleetCountUpperBound === 'number' && input.fleetCountUpperBound > 0
      ? input.fleetCountUpperBound
      : Math.max(fleet, Math.ceil(fleet * 1.25));
  const lo =
    typeof input.fleetCountLowerBound === 'number' && input.fleetCountLowerBound >= 0
      ? input.fleetCountLowerBound
      : Math.max(0, Math.floor(fleet * 0.75));

  if (ads >= lo && ads <= hi) {
    return { points: LEAD_SCORE_V1_COMPONENT_MAX.marketPlausibility, consistencyRatio: 1 };
  }
  const distance = ads < lo ? lo - ads : ads - hi;
  const span = Math.max(1, hi - lo);
  const consistencyRatio = Math.max(0, 1 - distance / span);
  const points = clampInt(consistencyRatio * LEAD_SCORE_V1_COMPONENT_MAX.marketPlausibility, 0, LEAD_SCORE_V1_COMPONENT_MAX.marketPlausibility);
  return { points, consistencyRatio };
}

function daysSince(date: Date, now: Date): number {
  return (now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24);
}

function scoreEngagement(
  input: LeadScoreV1Input,
  now: Date,
): { points: number; activityPoints: number; recencyPoints: number } {
  const count = Math.max(0, input.engagement.activityCountLast90Days);
  const activityPoints = clampInt(Math.min(10, count * 2), 0, 10);

  const recencySource =
    input.engagement.lastActivityAt ?? input.engagement.lastContactedAt ?? null;
  let recencyPoints = 0;
  if (recencySource) {
    const days = daysSince(recencySource, now);
    if (days <= 14) recencyPoints = 5;
    else if (days <= 30) recencyPoints = 4;
    else if (days <= 60) recencyPoints = 2;
    else if (days <= 90) recencyPoints = 1;
  }

  const points = clampInt(activityPoints + recencyPoints, 0, LEAD_SCORE_V1_COMPONENT_MAX.engagement);
  return { points, activityPoints, recencyPoints };
}

function scoreResearchConfidence(input: LeadScoreV1Input): {
  total: number;
  fieldCoverage: number;
  evidenceConfidence: number;
  sourceUrls: number;
  snapshotFreshness: number;
} {
  const completeness = scoreCompleteness(input);
  const fieldCoverage = clampInt((completeness.present / completeness.total) * 40, 0, 40);

  const evidenceKey = input.fleetEvidenceConfidence ?? 'UNKNOWN';
  const evidenceMap: Record<string, number> = {
    CONFIRMED: 25,
    ESTIMATED: 20,
    RANGE: 18,
    LOWER_BOUND_ONLY: 12,
    UNKNOWN: 8,
    CONTRADICTORY_LISTING: 5,
  };
  const evidenceConfidence = evidenceMap[evidenceKey] ?? 8;

  const urlCount = Math.max(0, input.researchSourceUrlCount);
  const sourceUrls = clampInt(Math.min(20, urlCount * 4), 0, 20);

  let snapshotFreshness = 10;
  if (typeof input.admittedSnapshotAgeDays === 'number') {
    const age = input.admittedSnapshotAgeDays;
    if (age <= 30) snapshotFreshness = 15;
    else if (age <= 90) snapshotFreshness = 12;
    else if (age <= 180) snapshotFreshness = 8;
    else snapshotFreshness = 4;
  }

  const total = clampInt(fieldCoverage + evidenceConfidence + sourceUrls + snapshotFreshness, 0, 100);
  return { total, fieldCoverage, evidenceConfidence, sourceUrls, snapshotFreshness };
}

/**
 * Deterministic PRS lead score v1.1 — no LLM; see LEAD_SCORING_CONTRACT.
 */
export function calculateLeadScoreV1(
  input: LeadScoreV1Input,
  options?: { now?: Date },
): LeadScoreV1Result {
  const now = options?.now ?? new Date();
  const economic = scoreEconomic(input);
  const digital = scoreDigital(input);
  const completeness = scoreCompleteness(input);
  const market = scoreMarketPlausibility(input);
  const engagement = scoreEngagement(input, now);
  const research = scoreResearchConfidence(input);

  const leadScore = clampInt(
    economic.points +
      digital.points +
      completeness.points +
      market.points +
      engagement.points,
    0,
    LEAD_SCORE_V1_TOTAL_MAX,
  );

  return {
    version: LEAD_SCORE_V1_VERSION,
    economic: economic.points,
    digital: digital.points,
    completeness: completeness.points,
    marketPlausibility: market.points,
    engagement: engagement.points,
    leadScore,
    researchConfidenceScore: research.total,
    explainability: {
      version: LEAD_SCORE_V1_VERSION,
      economic: {
        bandBase: economic.bandBase,
        fleetRaw: economic.fleetRaw,
        fleetWeighted: economic.fleetWeighted,
        legalCapApplied: economic.legalCapApplied,
      },
      digital: { website: digital.website, booking: digital.booking },
      completeness: { present: completeness.present, total: completeness.total },
      marketPlausibility: {
        consistencyRatio: market.consistencyRatio,
        points: market.points,
      },
      engagement: {
        activityPoints: engagement.activityPoints,
        recencyPoints: engagement.recencyPoints,
      },
      researchConfidence: {
        fieldCoverage: research.fieldCoverage,
        evidenceConfidence: research.evidenceConfidence,
        sourceUrls: research.sourceUrls,
        snapshotFreshness: research.snapshotFreshness,
      },
    },
  };
}