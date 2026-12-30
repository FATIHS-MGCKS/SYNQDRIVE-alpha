/** PRS lead score contract version — {@link architecture/prospects/LEAD_SCORING_CONTRACT.md}. */
export const LEAD_SCORE_V1_VERSION = 'lead_score_v1.1.0' as const;

export const LEAD_SCORE_V1_COMPONENT_MAX = {
  economic: 35,
  digital: 20,
  completeness: 15,
  marketPlausibility: 15,
  engagement: 15,
} as const;

export const LEAD_SCORE_V1_TOTAL_MAX = 100;

/** Potential band base points (max 15 inside `economic`). */
export const LEAD_SCORE_V1_BAND_BASE_POINTS: Record<string, number> = {
  VERY_HIGH: 15,
  HIGH: 13,
  MEDIUM_HIGH: 11,
  MEDIUM: 9,
  MEDIUM_LOW: 6,
  LOW: 4,
  UNKNOWN: 7,
  QUALIFICATION_REQUIRED: 9,
  LEGAL_REVIEW_REQUIRED: 9,
  LEGAL_AND_QUALIFICATION: 9,
};

export const LEAD_SCORE_V1_ECONOMIC_LEGAL_CAP = 10;

export const LEAD_SCORE_V1_FLEET_CONFIDENCE_WEIGHT: Record<string, number> = {
  CONFIRMED: 1,
  ESTIMATED: 0.85,
  RANGE: 0.75,
  LOWER_BOUND_ONLY: 0.6,
  UNKNOWN: 0.5,
  CONTRADICTORY_LISTING: 0.4,
};