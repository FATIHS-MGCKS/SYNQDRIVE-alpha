/** Display projections for PDI read models (PDI-T-301). Plate fields are never part of these shapes (PDI-T-303). */

export type PdiVehicleDisplayProjectionDto = {
  vehicleId: string;
  displayLabel: string;
};

export type PdiOrganizationDisplayProjectionDto = {
  organizationId: string;
  displayName: string;
};

export type PdiIdentitySummaryProjectionDto = {
  evaluatedAt: string;
  matchCount: number;
  driftCount: number;
  unconfirmedCount: number;
};

export type PdiListPaginationMetaDto = {
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
};

export const PDI_READ_LIST_SORT_FIELDS = [
  'internalInventoryNumber',
  'status',
  'recordedAt',
  'updatedAt',
] as const;

export type PdiReadListSortField = (typeof PDI_READ_LIST_SORT_FIELDS)[number];

export const PDI_READ_LIST_SORT_ORDERS = ['asc', 'desc'] as const;

export type PdiReadListSortOrder = (typeof PDI_READ_LIST_SORT_ORDERS)[number];