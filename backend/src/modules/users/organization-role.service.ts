import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MembershipRole,
  MembershipStatus,
  OrganizationRole,
  OrganizationRoleVersionStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { normalizeMembershipPermissions } from '@shared/auth/permission.util';
import { computeEffectiveAccess } from './policies/effective-access-engine';
import { assertNotLastEffectiveOrgAdmin } from './org-admin-protection.util';
import { hasStructuralRoleChanges } from './policies/role-change-impact.policy';
import { DEFAULT_ORGANIZATION_ROLE_TEMPLATES } from './defaults/organization-role.defaults';
import { UserAccessAuditService, UserAccessAuditAction } from './user-access-audit.service';
import { OrganizationRoleVersionService } from './organization-role-version.service';
import { acquireCanonicalSecurityMutationLocks } from '@modules/auth/iam-security-mutation-concurrency';
import type { CreateOrganizationRoleDto, UpdateOrganizationRoleDto } from './dto/organization-role.dto';

const INVITE_EXPIRY_DAYS = 7;

@Injectable()
export class OrganizationRoleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly userAudit: UserAccessAuditService,
    private readonly roleVersionService: OrganizationRoleVersionService,
  ) {}

  async ensureDefaultRoles(
    orgId: string,
    createdByUserId?: string,
    client: Pick<
      PrismaService,
      'organizationRole' | 'organizationRoleVersion'
    > = this.prisma,
  ): Promise<void> {
    const count = await client.organizationRole.count({
      where: { organizationId: orgId, isSystemTemplate: true },
    });
    if (count >= DEFAULT_ORGANIZATION_ROLE_TEMPLATES.length) return;

    for (const template of DEFAULT_ORGANIZATION_ROLE_TEMPLATES) {
      const role = await client.organizationRole.upsert({
        where: {
          organizationId_systemKey: {
            organizationId: orgId,
            systemKey: template.systemKey,
          },
        },
        create: {
          organizationId: orgId,
          name: template.name,
          description: template.description,
          systemKey: template.systemKey,
          isSystemTemplate: true,
          isDefault: template.isDefault ?? false,
          isActive: true,
          membershipRole: template.membershipRole,
          permissions: template.permissions as unknown as Prisma.InputJsonValue,
          fieldAgentAccessDefault: template.fieldAgentAccessDefault ?? false,
          createdByUserId: createdByUserId ?? null,
        },
        update: {},
      });

      const versionCount = await client.organizationRoleVersion.count({
        where: { organizationRoleId: role.id },
      });
      if (versionCount === 0) {
        await this.roleVersionService.createInitialVersionForRole(
          role,
          createdByUserId,
          'System template seed — initial approved version',
          client,
        );
      }
    }
  }

  /** Validates system templates plus an approved v1 per template (onboarding gate). */
  async assertOrganizationSystemRolesProvisioned(
    orgId: string,
    client: Pick<
      PrismaService,
      'organizationRole' | 'organizationRoleVersion'
    > = this.prisma,
  ): Promise<void> {
    for (const template of DEFAULT_ORGANIZATION_ROLE_TEMPLATES) {
      const role = await client.organizationRole.findFirst({
        where: {
          organizationId: orgId,
          systemKey: template.systemKey,
          isSystemTemplate: true,
          isActive: true,
        },
      });
      if (!role) {
        throw new BadRequestException({
          code: 'ORGANIZATION_ONBOARDING_INCOMPLETE',
          message: 'Default organization roles were not provisioned completely',
        });
      }

      const approvedVersion = await client.organizationRoleVersion.findFirst({
        where: {
          organizationRoleId: role.id,
          organizationId: orgId,
          status: OrganizationRoleVersionStatus.APPROVED,
        },
      });
      if (!approvedVersion) {
        throw new BadRequestException({
          code: 'ORGANIZATION_ONBOARDING_INCOMPLETE',
          message: 'Default organization roles were not provisioned completely',
        });
      }
    }
  }

  async listRoles(orgId: string) {
    await this.ensureDefaultRoles(orgId);
    const roles = await this.prisma.organizationRole.findMany({
      where: { organizationId: orgId, isActive: true },
      orderBy: [{ isSystemTemplate: 'desc' }, { name: 'asc' }],
    });
    return roles.map((r) => this.mapRole(r));
  }

  async getRole(orgId: string, roleId: string) {
    const role = await this.findRoleOrThrow(orgId, roleId);
    return this.mapRole(role);
  }

  async createRole(
    orgId: string,
    dto: CreateOrganizationRoleDto,
    actorUserId?: string,
  ) {
    const permissions = normalizeMembershipPermissions(dto.permissions);
    const role = await this.prisma.organizationRole.create({
      data: {
        organizationId: orgId,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        systemKey: null,
        isSystemTemplate: false,
        isDefault: false,
        isActive: true,
        membershipRole: dto.membershipRole as MembershipRole,
        permissions: permissions
          ? (permissions as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        stationScopeDefault: dto.stationScopeDefault?.trim() || null,
        defaultStationIds: dto.defaultStationIds?.length
          ? dto.defaultStationIds
          : Prisma.JsonNull,
        fieldAgentAccessDefault: dto.fieldAgentAccessDefault ?? false,
        createdByUserId: actorUserId ?? null,
      },
    });

    await this.roleVersionService.createInitialVersionForRole(
      role,
      actorUserId,
      'Role created — initial approved version',
    );

    void this.userAudit.record({
      organizationId: orgId,
      actorUserId,
      auditAction: UserAccessAuditAction.ROLE_CREATED,
      targetRoleId: role.id,
      description: `Rolle „${role.name}" erstellt`,
      after: this.mapRole(role),
    });

    return this.mapRole(role);
  }

  async updateRole(
    orgId: string,
    roleId: string,
    dto: UpdateOrganizationRoleDto,
    actorUserId?: string,
  ) {
    if (hasStructuralRoleChanges(dto)) {
      throw new BadRequestException(
        'Structural role changes require previewRoleChange and applyRoleChange',
      );
    }

    const before = await this.findRoleOrThrow(orgId, roleId);
    if (before.isSystemTemplate && dto.name && dto.name !== before.name) {
      throw new BadRequestException('System role templates cannot be renamed');
    }
    if (
      before.isSystemTemplate &&
      (dto.permissions !== undefined ||
        dto.membershipRole !== undefined ||
        dto.fieldAgentAccessDefault !== undefined ||
        dto.stationScopeDefault !== undefined ||
        dto.defaultStationIds !== undefined)
    ) {
      throw new BadRequestException(
        'Systemvorlagen können nur in Name und Beschreibung bearbeitet werden',
      );
    }

    const role = await this.prisma.organizationRole.update({
      where: { id: roleId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description?.trim() || null }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });

    void this.userAudit.record({
      organizationId: orgId,
      actorUserId,
      auditAction: UserAccessAuditAction.ROLE_UPDATED,
      targetRoleId: role.id,
      description: `Rolle „${role.name}" aktualisiert`,
      before: this.mapRole(before),
      after: this.mapRole(role),
    });

    return this.mapRole(role);
  }

  async duplicateRole(orgId: string, roleId: string, actorUserId?: string) {
    const source = await this.findRoleOrThrow(orgId, roleId);
    return this.createRole(
      orgId,
      {
        name: `${source.name} (Kopie)`,
        description: source.description ?? undefined,
        membershipRole: source.membershipRole,
        permissions: source.permissions as Record<string, { read: boolean; write: boolean; manage?: boolean }> | undefined,
        stationScopeDefault: source.stationScopeDefault ?? undefined,
        defaultStationIds: Array.isArray(source.defaultStationIds)
          ? (source.defaultStationIds as string[])
          : undefined,
        fieldAgentAccessDefault: source.fieldAgentAccessDefault,
      },
      actorUserId,
    );
  }

  async deleteRole(orgId: string, roleId: string, actorUserId?: string) {
    const role = await this.findRoleOrThrow(orgId, roleId);
    if (role.isSystemTemplate) {
      throw new BadRequestException('System role templates cannot be deleted');
    }

    const deactivated = await this.prisma.$transaction(async (tx) => {
      await acquireCanonicalSecurityMutationLocks(tx, {
        organizationIds: [orgId],
        userIds: actorUserId ? [actorUserId] : [],
      });
      const liveRole = await tx.organizationRole.findFirst({
        where: { id: roleId, organizationId: orgId, isActive: true },
      });
      if (!liveRole) throw new NotFoundException('Role not found');

      const inUse = await tx.organizationMembership.count({
        where: {
          organizationId: orgId,
          organizationRoleId: roleId,
          status: { not: MembershipStatus.REMOVED },
        },
      });
      if (inUse > 0) {
        throw new BadRequestException('Role is assigned to users and cannot be deleted');
      }

      await tx.organizationRole.update({
        where: { id: roleId },
        data: { isActive: false },
      });
      return liveRole;
    });

    void this.userAudit.record({
      organizationId: orgId,
      actorUserId,
      auditAction: UserAccessAuditAction.ROLE_DELETED,
      targetRoleId: roleId,
      description: `Rolle „${role.name}" deaktiviert`,
      before: this.mapRole(deactivated),
    });

    return { deleted: true };
  }

  async permissionPreview(orgId: string, roleId: string) {
    const role = await this.findRoleOrThrow(orgId, roleId);
    const normalized = normalizeMembershipPermissions(role.permissions);
    const effectiveAccess = computeEffectiveAccess({
      membership: {
        role: role.membershipRole,
        status: MembershipStatus.ACTIVE,
        organizationId: orgId,
        organizationRoleId: role.id,
        permissions: normalized,
        stationScope: role.stationScopeDefault,
        stationIds: Array.isArray(role.defaultStationIds)
          ? role.defaultStationIds
          : [],
        fieldAgentAccess: role.fieldAgentAccessDefault,
      },
      organizationRole: {
        id: role.id,
        permissions: role.permissions,
        membershipRole: role.membershipRole,
        stationScopeDefault: role.stationScopeDefault,
        defaultStationIds: role.defaultStationIds,
        fieldAgentAccessDefault: role.fieldAgentAccessDefault,
      },
      resourceContext: { organizationId: orgId },
    });
    return {
      roleId: role.id,
      name: role.name,
      membershipRole: role.membershipRole,
      permissions: normalized,
      fieldAgentAccessDefault: role.fieldAgentAccessDefault,
      stationScopeDefault: role.stationScopeDefault,
      defaultStationIds: Array.isArray(role.defaultStationIds)
        ? role.defaultStationIds
        : [],
      effectiveAccess,
    };
  }

  async assignRoleToUser(
    orgId: string,
    userId: string,
    roleId: string,
    actorUserId?: string,
  ) {
    const role = await this.findRoleOrThrow(orgId, roleId);
    const membership = await this.prisma.organizationMembership.findFirst({
      where: { organizationId: orgId, userId },
    });
    if (!membership) {
      throw new NotFoundException('User not found in organization');
    }

    if (
      membership.role === MembershipRole.ORG_ADMIN &&
      role.membershipRole !== MembershipRole.ORG_ADMIN &&
      membership.status === MembershipStatus.ACTIVE
    ) {
      await assertNotLastEffectiveOrgAdmin(this.prisma, orgId, userId);
    }

    const { assignment, membership: updated } =
      await this.roleVersionService.assignRoleToMembership(
        orgId,
        membership.id,
        roleId,
        actorUserId,
      );

    void this.userAudit.record({
      organizationId: orgId,
      actorUserId,
      auditAction: UserAccessAuditAction.ROLE_ASSIGNED,
      targetUserId: userId,
      targetRoleId: role.id,
      description: `Rolle „${role.name}" zugewiesen`,
      before: { organizationRoleId: membership.organizationRoleId },
      after: {
        organizationRoleId: updated.organizationRoleId,
        assignmentId: assignment.id,
        assignmentMode: assignment.assignmentMode,
      },
    });

    return updated;
  }

  async resolveRoleForInvite(
    orgId: string,
    organizationRoleId?: string,
  ): Promise<OrganizationRole | null> {
    if (!organizationRoleId) return null;
    return this.findRoleOrThrow(orgId, organizationRoleId);
  }

  get inviteExpiryDays(): number {
    return INVITE_EXPIRY_DAYS;
  }

  private async findRoleOrThrow(orgId: string, roleId: string) {
    const role = await this.prisma.organizationRole.findFirst({
      where: { id: roleId, organizationId: orgId, isActive: true },
    });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  private mapRole(role: OrganizationRole) {
    return {
      id: role.id,
      organizationId: role.organizationId,
      name: role.name,
      description: role.description,
      systemKey: role.systemKey,
      isSystemTemplate: role.isSystemTemplate,
      isDefault: role.isDefault,
      isActive: role.isActive,
      membershipRole: role.membershipRole,
      permissions: normalizeMembershipPermissions(role.permissions),
      stationScopeDefault: role.stationScopeDefault,
      defaultStationIds: Array.isArray(role.defaultStationIds)
        ? role.defaultStationIds
        : [],
      fieldAgentAccessDefault: role.fieldAgentAccessDefault,
      createdAt: role.createdAt.toISOString(),
      updatedAt: role.updatedAt.toISOString(),
    };
  }
}
