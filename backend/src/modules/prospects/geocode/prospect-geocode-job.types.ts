export const PROSPECT_GEOCODE_JOB_NAME = 'prospect.location.geocode' as const;

export type ProspectGeocodeJobData = {
  prospectId: string;
  locationId: string;
  addressRevision: string;
};