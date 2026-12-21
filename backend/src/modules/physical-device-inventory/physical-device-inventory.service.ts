import { Injectable } from '@nestjs/common';
import {
  PhysicalDeviceAssignmentKind,
  PhysicalDeviceIdentityStatus,
  PhysicalDeviceIntakeSource,
  PhysicalDeviceInventoryAuditEventKind,
  PhysicalDeviceInventoryStatus,
  PhysicalDeviceModelCode,
  Prisma,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '@shared/database/prisma.service';
import { isPrismaUniqueViolation } from '@shared/database/prisma-error.util';
import type { ManualIntakePhysicalDeviceDto } from './dto/manual-intake-physical-device.dto';
import { buildManualIntakePayloadFingerprint } from './physical-device-intake.fingerprint';
import { normalizePhysicalDeviceIdentifiers } from './physical-device-identifier.normalize';
import {
  physicalDeviceIdempotencyPayloadMismatch,
  physicalDeviceImeiConflict,
  physicalDeviceOwnerOrgNotFound,
  physicalDeviceSerialConflict,
} from './physical-device-inventory.errors';
import { maskDeviceImei, maskDeviceSerial } from './physical-device-identifier.mask';
import {
  PHYSICAL_DEVICE_MANUFACTURER_BY_MODEL,
  type PhysicalDeviceListItemDto,
  type PhysicalDeviceListResponseDto,
  type PhysicalDeviceStockSummaryDto,
} from './physical-device-inventory.types';
import { loadPdiReadProjectionMaps } from './pdi-read-projection.loader';
import type { PdiReadProjectionLookupMaps } from './pdi-read-projection.loader';
import type {
  PdiReadListSortField,
  PdiReadListSortOrder,
} from './pdi-read-projection.types';
import { PdiIdentityMonitoringService } from './pdi-identity-monitoring.service';
import type { ListPhysicalDevicesQueryDto } from './dto/list-physical-devices-query.dto';
import type { VerifyPhysicalDeviceIdentityDto } from './dto/verify-physical-device-identity.dto';
import type { InstallPhysicalDeviceDto } from './dto/install-physical-device.dto';
import {
  isPhysicalDeviceInventoryP1b1WritesEnabled,
  isPhysicalDeviceInventoryP1b2WritesEnabled,
} from './physical-device-inventory.config';
import {
  installPhysicalDeviceOnVehicleTx,
  verifyPhysicalDeviceIdentityTx,
} from './physical-device-inventory-p1b1.writes';
import {
  markPhysicalDeviceDefectiveTx,
  markPhysicalDeviceLostTx,
  retirePhysicalDeviceTx,
  returnPhysicalDeviceToStockTx,
  selectActiveVehicleInstallAssignment,
  uninstallPhysicalDeviceTx,
} from './physical-device-inventory-p1b2.writes';
import type { MarkPhysicalDeviceDefectiveDto } from './dto/mark-physical-device-defective.dto';
import type { MarkPhysicalDeviceLostDto } from './dto/mark-physical-device-lost.dto';
import type { RetirePhysicalDeviceDto } from './dto/retire-physical-device.dto';
import type { ReturnPhysicalDeviceToStockDto } from './dto/return-physical-device-to-stock.dto';
import type { UninstallPhysicalDeviceDto } from './dto/uninstall-physical-device.dto';
import {
  physicalDeviceNotFound,
  physicalDeviceP1b1WritesDisabled,
  physicalDeviceP1b2WritesDisabled,
} from './physical-device-inventory.errors';
import type { PhysicalDeviceDetailDto } from './physical-device-inventory.types';

const MANUAL_INTAKE_IDENTITY_STATUS = PhysicalDeviceIdentityStatus.NEEDS_CLARIFICATION;

function allocateInternalInventoryNumber(): string {
  return `PDI-${randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
}

function readAssignmentPayloadFingerprint(metadataJson: unknown): string | null {
  if (!metadataJson || typeof metadataJson !== 'object' || Array.isArray(metadataJson)) {
    return null;
  }
  const value = (metadataJson as Record<string, unknown>).payloadFingerprint;
  return typeof value === 'string' ? value : null;
}

function emptyPdiReadProjectionMaps(): PdiReadProjectionLookupMaps {
  return {
    vehiclesById: new Map(),
    organizationsById: new Map(),
    vehicleProjectionById: new Map(),
    organizationProjectionById: new Map(),
  };
}

function resolveListOrderBy(
  sortBy: PdiReadListSortField,
  sortOrder: PdiReadListSortOrder,
): Prisma.PhysicalDeviceOrderByWithRelationInput[] {
  const direction = sortOrder === 'asc' ? 'asc' : 'desc';
  const primaryKey =
    sortBy === 'internalInventoryNumber'
      ? 'internalInventoryNumber'
      : sortBy === 'status'
        ? 'status'
        : sortBy === 'updatedAt'
          ? 'updatedAt'
          : 'recordedAt';
  return [{ [primaryKey]: direction }, { id: 'asc' }];
}

@Injectable()
export class PhysicalDeviceInventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly identityMonitoring: PdiIdentityMonitoringService,
  ) {}

  private assertP1b1WritesEnabled(): void {
    if (!isPhysicalDeviceInventoryP1b1WritesEnabled()) {
      throw physicalDeviceP1b1WritesDisabled();
    }
  }

  private assertP1b2WritesEnabled(): void {
    if (!isPhysicalDeviceInventoryP1b2WritesEnabled()) {
      throw physicalDeviceP1b2WritesDisabled();
    }
  }

  private listItemMapper = (row: Parameters<PhysicalDeviceInventoryService['toListItem']>[0]) =>
    this.toListItem(
      row,
      this.resolveActiveAssignmentContext(row.assignments),
      emptyPdiReadProjectionMaps(),
    );

  async listDevices(query: ListPhysicalDevicesQueryDto): Promise<PhysicalDeviceListResponseDto> {
    const where: Prisma.PhysicalDeviceWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.modelCode) where.modelCode = query.modelCode;
    if (query.warehouseLocation) where.warehouseLocation = query.warehouseLocation;
    if (query.ownerOrganizationId) where.ownerOrganizationId = query.ownerOrganizationId;
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { internalInventoryNumber: { contains: q, mode: 'insensitive' } },
        { serialNumber: { contains: q, mode: 'insensitive' } },
        { warehouseLocation: { contains: q, mode: 'insensitive' } },
      ];
    }

    const take = Math.min(Math.max(query.limit ?? 50, 1), 200);
    const skip = Math.max(query.offset ?? 0, 0);
    const sortBy: PdiReadListSortField = query.sortBy ?? 'internalInventoryNumber';
    const sortOrder: PdiReadListSortOrder = query.sortOrder ?? 'asc';
    const orderBy = resolveListOrderBy(sortBy, sortOrder);

    const [rows, total] = await Promise.all([
      this.prisma.physicalDevice.findMany({
        where,
        orderBy,
        take,
        skip,
        include: {
          assignments: {
            where: { vehicleId: { not: null }, effectiveTo: null },
            orderBy: { effectiveFrom: 'desc' },
            take: 1,
          },
        },
      }),
      this.prisma.physicalDevice.count({ where }),
    ]);

    const projectionMaps = await this.loadProjectionMapsForDeviceRows(rows);
    const items = rows.map((row) =>
      this.toListItem(row, this.resolveActiveAssignmentContext(row.assignments), projectionMaps),
    );

    return {
      total,
      limit: take,
      offset: skip,
      hasMore: skip + items.length < total,
      items,
    };
  }

  async getStockSummary(): Promise<PhysicalDeviceStockSummaryDto> {
    const [total, byStatus, byModel, byLocation] = await Promise.all([
      this.prisma.physicalDevice.count(),
      this.prisma.physicalDevice.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.physicalDevice.groupBy({ by: ['modelCode'], _count: { _all: true } }),
      this.prisma.physicalDevice.groupBy({
        by: ['warehouseLocation'],
        _count: { _all: true },
        orderBy: { warehouseLocation: 'asc' },
      }),
    ]);

    const statusMap = Object.values(PhysicalDeviceInventoryStatus).reduce(
      (acc, s) => {
        acc[s] = 0;
        return acc;
      },
      {} as Record<PhysicalDeviceInventoryStatus, number>,
    );
    for (const row of byStatus) {
      statusMap[row.status] = row._count._all;
    }

    const modelMap = Object.values(PhysicalDeviceModelCode).reduce(
      (acc, m) => {
        acc[m] = 0;
        return acc;
      },
      {} as Record<PhysicalDeviceModelCode, number>,
    );
    for (const row of byModel) {
      modelMap[row.modelCode] = row._count._all;
    }

    let identitySummary: PhysicalDeviceStockSummaryDto['identitySummary'] = null;
    try {
      const snapshot = await this.identityMonitoring.getLiveSnapshot();
      identitySummary = {
        evaluatedAt: snapshot.evaluatedAt,
        matchCount: snapshot.summary.matchCount,
        driftCount: snapshot.summary.driftCount,
        unconfirmedCount: snapshot.summary.unconfirmedCount,
      };
    } catch {
      identitySummary = null;
    }

    return {
      total,
      byStatus: statusMap,
      byModel: modelMap,
      byWarehouseLocation: byLocation.map((row) => ({
        warehouseLocation: row.warehouseLocation,
        count: row._count._all,
      })),
      identitySummary,
    };
  }

  async getDeviceDetail(deviceId: string): Promise<PhysicalDeviceDetailDto> {
    const row = await this.prisma.physicalDevice.findUnique({
      where: { id: deviceId },
      include: {
        assignments: { orderBy: { effectiveFrom: 'desc' }, take: 50 },
        auditEvents: { orderBy: { createdAt: 'desc' }, take: 50 },
      },
    });
    if (!row) {
      throw physicalDeviceNotFound();
    }
    const activeInstall = selectActiveVehicleInstallAssignment(row.assignments);
    const activeAssignments = activeInstall ? [activeInstall] : [];
    const projectionMaps = await this.loadProjectionMapsForAssignments(row.assignments, row);
    const list = this.toListItem(
      { ...row, assignments: activeAssignments },
      this.resolveActiveAssignmentContext(activeAssignments),
      projectionMaps,
    );
    const identityEvidence = row.identityEvidenceJson as Record<string, unknown> | null;
    const verification = identityEvidence?.verification;
    return {
      ...list,
      activeInstallAssignmentId: activeInstall?.id ?? null,
      intakeNotes: row.intakeNotes,
      identityEvidenceSummary:
        verification && typeof verification === 'object'
          ? String((verification as Record<string, unknown>).verificationMethod ?? 'pending')
          : row.identityStatus === PhysicalDeviceIdentityStatus.VERIFIED
            ? 'verified'
            : null,
      assignmentHistory: row.assignments.map((a) => ({
        id: a.id,
        assignmentKind: a.assignmentKind,
        vehicleId: a.vehicleId,
        organizationId: a.organizationId,
        effectiveFrom: a.effectiveFrom.toISOString(),
        effectiveTo: a.effectiveTo?.toISOString() ?? null,
        actorUserId: a.actorUserId,
        vehicle: a.vehicleId
          ? (projectionMaps.vehicleProjectionById.get(a.vehicleId) ?? null)
          : null,
        organization: a.organizationId
          ? (projectionMaps.organizationProjectionById.get(a.organizationId) ?? null)
          : null,
      })),
      auditHistory: row.auditEvents.map((e) => ({
        id: e.id,
        eventKind: e.eventKind,
        createdAt: e.createdAt.toISOString(),
        actorUserId: e.actorUserId,
        evidenceSummary: e.eventKind,
      })),
    };
  }

  async verifyIdentity(
    deviceId: string,
    dto: VerifyPhysicalDeviceIdentityDto,
    actorUserId: string | null,
  ) {
    this.assertP1b1WritesEnabled();
    return verifyPhysicalDeviceIdentityTx(
      this.prisma,
      deviceId,
      dto,
      actorUserId,
      this.listItemMapper,
    );
  }

  async installOnVehicle(
    deviceId: string,
    dto: InstallPhysicalDeviceDto,
    actorUserId: string | null,
  ) {
    this.assertP1b1WritesEnabled();
    return installPhysicalDeviceOnVehicleTx(
      this.prisma,
      deviceId,
      dto,
      actorUserId,
      this.listItemMapper,
    );
  }

  async uninstallFromVehicle(
    deviceId: string,
    dto: UninstallPhysicalDeviceDto,
    actorUserId: string | null,
  ) {
    this.assertP1b2WritesEnabled();
    return uninstallPhysicalDeviceTx(
      this.prisma,
      deviceId,
      dto,
      actorUserId,
      this.listItemMapper,
    );
  }

  async returnToStock(
    deviceId: string,
    dto: ReturnPhysicalDeviceToStockDto,
    actorUserId: string | null,
  ) {
    this.assertP1b2WritesEnabled();
    return returnPhysicalDeviceToStockTx(
      this.prisma,
      deviceId,
      dto,
      actorUserId,
      this.listItemMapper,
    );
  }

  async markDefective(
    deviceId: string,
    dto: MarkPhysicalDeviceDefectiveDto,
    actorUserId: string | null,
  ) {
    this.assertP1b2WritesEnabled();
    return markPhysicalDeviceDefectiveTx(
      this.prisma,
      deviceId,
      dto,
      actorUserId,
      this.listItemMapper,
    );
  }

  async markLost(deviceId: string, dto: MarkPhysicalDeviceLostDto, actorUserId: string | null) {
    this.assertP1b2WritesEnabled();
    return markPhysicalDeviceLostTx(
      this.prisma,
      deviceId,
      dto,
      actorUserId,
      this.listItemMapper,
    );
  }

  async retire(deviceId: string, dto: RetirePhysicalDeviceDto, actorUserId: string | null) {
    this.assertP1b2WritesEnabled();
    return retirePhysicalDeviceTx(
      this.prisma,
      deviceId,
      dto,
      actorUserId,
      this.listItemMapper,
    );
  }

  async manualIntake(
    dto: ManualIntakePhysicalDeviceDto,
    actorUserId: string | null,
  ): Promise<PhysicalDeviceListItemDto> {
    const payloadFingerprint = buildManualIntakePayloadFingerprint(dto);
    const normalized = normalizePhysicalDeviceIdentifiers({
      modelCode: dto.modelCode,
      serialNumber: dto.serialNumber,
      imei: dto.imei,
    });
    const warehouseLocation = dto.warehouseLocation.trim();
    const ownerOrganizationId = dto.ownerOrganizationId ?? null;
    const idempotencyKey = dto.idempotencyKey?.trim() || null;

    if (idempotencyKey) {
      const existingAssignment = await this.prisma.physicalDeviceAssignment.findUnique({
        where: { idempotencyKey },
        include: {
          physicalDevice: {
            include: {
              assignments: {
                where: { vehicleId: { not: null }, effectiveTo: null },
                take: 1,
              },
            },
          },
        },
      });
      if (existingAssignment?.physicalDevice) {
        const storedFingerprint = readAssignmentPayloadFingerprint(existingAssignment.metadataJson);
        if (storedFingerprint && storedFingerprint !== payloadFingerprint) {
          throw physicalDeviceIdempotencyPayloadMismatch();
        }
        return this.toListItem(
          existingAssignment.physicalDevice,
          this.resolveActiveAssignmentContext(existingAssignment.physicalDevice.assignments),
          emptyPdiReadProjectionMaps(),
        );
      }
    }

    if (ownerOrganizationId) {
      const org = await this.prisma.organization.findUnique({
        where: { id: ownerOrganizationId },
        select: { id: true },
      });
      if (!org) {
        throw physicalDeviceOwnerOrgNotFound();
      }
    }

    const recordedAt = new Date();
    const manufacturer = PHYSICAL_DEVICE_MANUFACTURER_BY_MODEL[dto.modelCode];
    const identityEvidenceJson = {
      intakeKind: 'MANUAL_MASTER_ADMIN',
      confirmationLevel: 'MANUAL_INTAKE_UNVERIFIED',
      recordedAt: recordedAt.toISOString(),
      actorUserId,
      serialClarificationReason: normalized.serialClarificationReason,
      imeiClarificationReason: normalized.imeiClarificationReason,
      payloadFingerprint,
    };

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const device = await tx.physicalDevice.create({
          data: {
            internalInventoryNumber: allocateInternalInventoryNumber(),
            manufacturer,
            modelCode: dto.modelCode,
            serialNumber: normalized.serialNumber,
            imei: normalized.imei,
            ownerOrganizationId,
            warehouseLocation,
            status: PhysicalDeviceInventoryStatus.AVAILABLE,
            identityStatus: MANUAL_INTAKE_IDENTITY_STATUS,
            recordedAt,
            intakeSource: PhysicalDeviceIntakeSource.MANUAL_MASTER_ADMIN,
            identityEvidenceJson: identityEvidenceJson as Prisma.InputJsonValue,
            intakeNotes: dto.intakeNotes?.trim() || null,
            createdByUserId: actorUserId,
          },
        });

        await tx.physicalDeviceAssignment.create({
          data: {
            physicalDeviceId: device.id,
            organizationId: ownerOrganizationId,
            vehicleId: null,
            assignmentKind: PhysicalDeviceAssignmentKind.INVENTORY_INTAKE,
            effectiveFrom: recordedAt,
            idempotencyKey,
            actorUserId,
            metadataJson: {
              warehouseLocation,
              identityStatus: MANUAL_INTAKE_IDENTITY_STATUS,
              payloadFingerprint,
            } as Prisma.InputJsonValue,
          },
        });

        await tx.physicalDeviceInventoryAuditEvent.create({
          data: {
            physicalDeviceId: device.id,
            eventKind: PhysicalDeviceInventoryAuditEventKind.MANUAL_INTAKE,
            actorUserId,
            payloadFingerprint,
            evidenceJson: {
              ...identityEvidenceJson,
              internalInventoryNumber: device.internalInventoryNumber,
              modelCode: dto.modelCode,
              serialNumberMasked: maskDeviceSerial(normalized.serialNumber),
              imeiMasked: maskDeviceImei(normalized.imei),
            } as Prisma.InputJsonValue,
          },
        });

        return device;
      });

      return this.toListItem(
        { ...created, assignments: [] },
        this.resolveActiveAssignmentContext([]),
        emptyPdiReadProjectionMaps(),
      );
    } catch (error) {
      if (isPrismaUniqueViolation(error) && normalized.serialNumber) {
        throw physicalDeviceSerialConflict();
      }
      if (isPrismaUniqueViolation(error) && normalized.imei) {
        throw physicalDeviceImeiConflict();
      }
      if (isPrismaUniqueViolation(error, ['idempotencyKey']) && idempotencyKey) {
        const replay = await this.prisma.physicalDeviceAssignment.findUnique({
          where: { idempotencyKey },
          include: { physicalDevice: { include: { assignments: { take: 0 } } } },
        });
        if (replay?.physicalDevice) {
          const storedFingerprint = readAssignmentPayloadFingerprint(replay.metadataJson);
          if (storedFingerprint && storedFingerprint !== payloadFingerprint) {
            throw physicalDeviceIdempotencyPayloadMismatch();
          }
          return this.toListItem(
            { ...replay.physicalDevice, assignments: [] },
            this.resolveActiveAssignmentContext([]),
            emptyPdiReadProjectionMaps(),
          );
        }
      }
      throw error;
    }
  }

  private resolveActiveAssignmentContext(
    assignments: Array<{ vehicleId: string | null; organizationId?: string | null }> | undefined,
  ): { vehicleId: string | null; assignedOrganizationId: string | null } {
    const active = assignments?.find((a) => a.vehicleId);
    return {
      vehicleId: active?.vehicleId ?? null,
      assignedOrganizationId: active?.organizationId ?? null,
    };
  }

  private async loadProjectionMapsForDeviceRows(
    rows: Array<{
      ownerOrganizationId: string | null;
      assignments?: Array<{ vehicleId: string | null; organizationId?: string | null }>;
    }>,
  ): Promise<PdiReadProjectionLookupMaps> {
    const vehicleIds: string[] = [];
    const organizationIds: string[] = [];
    for (const row of rows) {
      if (row.ownerOrganizationId) organizationIds.push(row.ownerOrganizationId);
      for (const assignment of row.assignments ?? []) {
        if (assignment.vehicleId) vehicleIds.push(assignment.vehicleId);
        if (assignment.organizationId) organizationIds.push(assignment.organizationId);
      }
    }
    return loadPdiReadProjectionMaps(this.prisma, { vehicleIds, organizationIds });
  }

  private async loadProjectionMapsForAssignments(
    assignments: Array<{ vehicleId: string | null; organizationId: string | null }>,
    device: { ownerOrganizationId: string | null },
  ): Promise<PdiReadProjectionLookupMaps> {
    const vehicleIds = assignments.map((a) => a.vehicleId).filter(Boolean) as string[];
    const organizationIds = [
      device.ownerOrganizationId,
      ...assignments.map((a) => a.organizationId),
    ].filter(Boolean) as string[];
    const maps = await loadPdiReadProjectionMaps(this.prisma, { vehicleIds, organizationIds });
    const missingOrgIds = [
      ...maps.vehiclesById.values(),
    ]
      .map((vehicle) => vehicle.organizationId)
      .filter((id): id is string => !!id && !maps.organizationsById.has(id));
    if (missingOrgIds.length === 0) {
      return maps;
    }
    const extra = await loadPdiReadProjectionMaps(this.prisma, {
      vehicleIds: [],
      organizationIds: missingOrgIds,
    });
    for (const [id, org] of extra.organizationsById) {
      maps.organizationsById.set(id, org);
      const projection = extra.organizationProjectionById.get(id);
      if (projection) maps.organizationProjectionById.set(id, projection);
    }
    return maps;
  }

  private toListItem(
    row: {
      id: string;
      internalInventoryNumber: string;
      manufacturer: string;
      modelCode: PhysicalDeviceModelCode;
      serialNumber: string | null;
      imei: string | null;
      ownerOrganizationId: string | null;
      warehouseLocation: string;
      status: PhysicalDeviceInventoryStatus;
      identityStatus: PhysicalDeviceIdentityStatus;
      recordedAt: Date;
      assignments?: Array<{ vehicleId: string | null; organizationId?: string | null }>;
    },
    activeContext: { vehicleId: string | null; assignedOrganizationId: string | null },
    projectionMaps: PdiReadProjectionLookupMaps,
  ): PhysicalDeviceListItemDto {
    const currentVehicleId = activeContext.vehicleId;
    const installEligible =
      row.identityStatus === PhysicalDeviceIdentityStatus.VERIFIED &&
      row.status === PhysicalDeviceInventoryStatus.AVAILABLE;

    const currentVehicle = currentVehicleId
      ? (projectionMaps.vehicleProjectionById.get(currentVehicleId) ?? null)
      : null;

    const ownerOrganization = row.ownerOrganizationId
      ? (projectionMaps.organizationProjectionById.get(row.ownerOrganizationId) ?? null)
      : null;

    let assignedOrganizationId = activeContext.assignedOrganizationId;
    if (!assignedOrganizationId && currentVehicleId) {
      assignedOrganizationId =
        projectionMaps.vehiclesById.get(currentVehicleId)?.organizationId ?? null;
    }
    const assignedOrganization = assignedOrganizationId
      ? (projectionMaps.organizationProjectionById.get(assignedOrganizationId) ?? null)
      : null;

    return {
      id: row.id,
      internalInventoryNumber: row.internalInventoryNumber,
      manufacturer: row.manufacturer,
      modelCode: row.modelCode,
      serialNumberMasked: maskDeviceSerial(row.serialNumber),
      imeiMasked: maskDeviceImei(row.imei),
      ownerOrganizationId: row.ownerOrganizationId,
      warehouseLocation: row.warehouseLocation,
      status: row.status,
      identityStatus: row.identityStatus,
      recordedAt: row.recordedAt.toISOString(),
      currentVehicleId,
      installEligible,
      ownerOrganization,
      assignedOrganization,
      currentVehicle,
    };
  }
}
