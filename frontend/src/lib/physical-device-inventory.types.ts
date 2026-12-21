/**
 * Physical Device Inventory — frontend API contract (aligned with backend DTOs).
 * Mirrors Prisma enums in `backend/prisma/schema.prisma` (PhysicalDevice*).
 */

export const PHYSICAL_DEVICE_MODEL_CODES = [
  'RUPTELA_R1',
  'RUPTELA_AIR_ONE',
  'SMART5',
  'OTHER',
] as const;

export type PhysicalDeviceModelCode = (typeof PHYSICAL_DEVICE_MODEL_CODES)[number];

export const PHYSICAL_DEVICE_INVENTORY_STATUSES = [
  'AVAILABLE',
  'RESERVED',
  'INSTALLED',
  'PENDING_RETURN',
  'DEFECTIVE',
  'LOST',
  'RETIRED',
] as const;

export type PhysicalDeviceInventoryStatus = (typeof PHYSICAL_DEVICE_INVENTORY_STATUSES)[number];

export const PHYSICAL_DEVICE_IDENTITY_STATUSES = ['VERIFIED', 'NEEDS_CLARIFICATION'] as const;

export type PhysicalDeviceIdentityStatus = (typeof PHYSICAL_DEVICE_IDENTITY_STATUSES)[number];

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

export type PhysicalDeviceListItemDto = {
  id: string;
  internalInventoryNumber: string;
  manufacturer: string;
  modelCode: PhysicalDeviceModelCode;
  serialNumberMasked: string | null;
  imeiMasked: string | null;
  ownerOrganizationId: string | null;
  warehouseLocation: string;
  status: PhysicalDeviceInventoryStatus;
  identityStatus: PhysicalDeviceIdentityStatus;
  recordedAt: string;
  currentVehicleId: string | null;
  installEligible: boolean;
  ownerOrganization?: PdiOrganizationDisplayProjectionDto | null;
  assignedOrganization?: PdiOrganizationDisplayProjectionDto | null;
  currentVehicle?: PdiVehicleDisplayProjectionDto | null;
};

export type PhysicalDeviceListResponseDto = {
  items: PhysicalDeviceListItemDto[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
};

export type PhysicalDeviceStockSummaryDto = {
  total: number;
  byStatus: Record<PhysicalDeviceInventoryStatus, number>;
  byModel: Record<PhysicalDeviceModelCode, number>;
  byWarehouseLocation: Array<{ warehouseLocation: string; count: number }>;
  identitySummary?: PdiIdentitySummaryProjectionDto | null;
};

export type ManualIntakePhysicalDeviceRequest = {
  modelCode: PhysicalDeviceModelCode;
  serialNumber?: string;
  imei?: string;
  warehouseLocation: string;
  ownerOrganizationId?: string | null;
  intakeNotes?: string;
  idempotencyKey?: string;
};

export type ManualIntakePhysicalDeviceResponse = PhysicalDeviceListItemDto;

export type PhysicalDeviceAssignmentHistoryItemDto = {
  id: string;
  assignmentKind: string;
  vehicleId: string | null;
  organizationId: string | null;
  effectiveFrom: string;
  effectiveTo: string | null;
  actorUserId: string | null;
  vehicle?: PdiVehicleDisplayProjectionDto | null;
  organization?: PdiOrganizationDisplayProjectionDto | null;
};

export type PhysicalDeviceAuditHistoryItemDto = {
  id: string;
  eventKind: string;
  createdAt: string;
  actorUserId: string | null;
  evidenceSummary: string;
};

export type PdiVehicleInstallSearchRowDto = {
  vehicleId: string;
  displayLabel: string;
  organizationId: string;
  organizationName: string | null;
};

export type PdiVehicleInstallSearchResponseDto = {
  data: PdiVehicleInstallSearchRowDto[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

export type PdiVehicleInstallSearchQuery = {
  q?: string;
  page?: number;
  limit?: number;
  organizationId?: string;
};

export type PhysicalDeviceDetailDto = PhysicalDeviceListItemDto & {
  intakeNotes: string | null;
  identityEvidenceSummary: string | null;
  activeInstallAssignmentId: string | null;
  assignmentHistory: PhysicalDeviceAssignmentHistoryItemDto[];
  auditHistory: PhysicalDeviceAuditHistoryItemDto[];
};

export type VerifyPhysicalDeviceIdentityRequest = {
  attestationKind: 'PROVIDER_DIMO_SERIAL_RECONCILIATION';
  providerReconciliationVehicleId?: string;
  reviewerUserId: string;
  reviewerNotes?: string;
  idempotencyKey?: string;
};

export type InstallPhysicalDeviceRequest = {
  vehicleId: string;
  installConfirmation: boolean;
  idempotencyKey?: string;
  installNotes?: string;
};

export type UninstallPhysicalDeviceRequest = {
  vehicleId: string;
  assignmentId: string;
  physicalUninstallConfirmed: boolean;
  uninstallReason: string;
  deviceConditionAfterUninstall: 'FUNCTIONAL' | 'DEFECTIVE';
  physicalReturnConfirmed: boolean;
  warehouseLocation?: string;
  defectDescription?: string;
  idempotencyKey?: string;
};

export type ReturnPhysicalDeviceToStockRequest = {
  warehouseLocation: string;
  physicalReturnConfirmed: boolean;
  returnNotes?: string;
  idempotencyKey?: string;
};

export type MarkPhysicalDeviceDefectiveRequest = {
  defectDescription: string;
  physicalInspectionConfirmed: boolean;
  idempotencyKey?: string;
};

export type MarkPhysicalDeviceLostRequest = {
  lossAttestationKind: 'MASTER_ADMIN_LOSS_CONFIRMATION';
  lossEvidenceNotes: string;
  idempotencyKey?: string;
};

export type RetirePhysicalDeviceRequest = {
  retireReason: string;
  retirementConfirmation: boolean;
  idempotencyKey?: string;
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

export type ListPhysicalDevicesQuery = {
  search?: string;
  status?: PhysicalDeviceInventoryStatus;
  modelCode?: PhysicalDeviceModelCode;
  warehouseLocation?: string;
  ownerOrganizationId?: string;
  limit?: number;
  offset?: number;
  sortBy?: PdiReadListSortField;
  sortOrder?: PdiReadListSortOrder;
};

export function isPhysicalDeviceModelCode(value: string): value is PhysicalDeviceModelCode {
  return (PHYSICAL_DEVICE_MODEL_CODES as readonly string[]).includes(value);
}

export function isPhysicalDeviceInventoryStatus(
  value: string,
): value is PhysicalDeviceInventoryStatus {
  return (PHYSICAL_DEVICE_INVENTORY_STATUSES as readonly string[]).includes(value);
}

export const PDI_IDENTITY_DRIFT_REASON_CODES = [
  'MATCH',
  'IDENTITY_UNCONFIRMED',
  'SWAP_SUSPECTED',
  'UNKNOWN_DEVICE',
  'ASSIGNMENT_MISMATCH',
] as const;

export type PdiIdentityDriftReasonCode = (typeof PDI_IDENTITY_DRIFT_REASON_CODES)[number];

export type PdiIdentityMonitoringDeviceRowDto = {
  physicalDeviceId: string;
  vehicleId: string;
  vehicleLabel: string;
  /** Omitted from API until IAM plate permission is proven (PDI-T-401 default-deny). */
  licensePlate?: string | null;
  dimoTokenId: number | null;
  expectedSerialMasked: string;
  observedSerialMasked: string | null;
  mirrorSyncedAt: string | null;
  identityStatus: PdiIdentityDriftReasonCode;
  confidence: 'HIGH' | 'CANDIDATE' | 'UNCONFIRMED' | 'CONFIRMED';
  detailCodes: string[];
  evidenceStale: boolean;
};

export type PdiIdentityMonitoringSnapshotDto = {
  evaluatedAt: string;
  evaluationScope: 'RUPTELA_R1_ACTIVE_INSTALL';
  lastSuccessfulDimoVehicleSyncAt: string | null;
  inventoryRegisteredCount: number;
  inventoryInstalledCount: number;
  summary: {
    matchCount: number;
    driftCount: number;
    unconfirmedCount: number;
  };
  devices: PdiIdentityMonitoringDeviceRowDto[];
  note: string;
};
