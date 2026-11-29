import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MembershipStatus,
  OrganizationRoleAssignmentMode,
  OrganizationRoleVersionStatus,
  OrganizationStatus,
  Prisma,
  UserStatus,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { MasterAdminAuditDeliveryService } from '@modules/activity-log/master-admin-audit-delivery.service';
import { MasterAdminAuditAction } from '@modules/activity-log/master-admin-audit.contract';
import { MasterAdminAuditScope } from '@prisma/client';
import { resolveMfaAuditFields } from '@modules/activity-log/master-admin-audit.util';
import { STEP_UP_ACTION } from '@modules/iam-mfa/iam-mfa.policy';
import { acquireSecurityOperationAdmissionLock } from '@modules/auth/refresh-token-session-concurrency';
import { acquireCanonicalSecurityMutationLocks } from '@modules/auth/iam-security-mutation-concurrency';
import { IamSessionPolicyService } from '@modules/auth/iam-session-policy.service';
import { OrganizationRoleVersionService } from '@modules/users/organization-role-version.service';
import { IamAuditService } from '@modules/users/iam-audit.service';
import { UserAccessAuditAction } from '@modules/users/user-access-audit.service';
import { computeEffectiveAccess } from '@modules/users/policies/effective-access-engine';
import { normalizeMembershipPermissions } from '@shared/auth/permission.util';
import { resolveMembershipSessionTriggers } from '@modules/users/policies/role-change-impact.policy';
import type { IamSessionInvalidationTrigger } from '@modules/users/policies/iam-session-invalidation.policy';
import { resolveSecurityOperationId } from './policies/master-security-membership-operation.policy';
import {
  assertPrivilegedMasterAdminActorInTx,
  type MasterSecurityPrivilegedAuditRequest,
} from './policies/master-security-privileged-admission';
import {
  buildMasterSecurityRoleAuditIdempotencyKey,
  buildMembershipRoleChangeFingerprint,
  MASTER_SECURITY_MEMBERSHIP_ROLE_OPERATION_DOMAIN,
  outboxMatchesRoleOperation,
  readRoleOperationResultFromOutbox,
  type MasterSecurityRoleOperationBinding,
  type MasterSecurityRoleOperationResultSnapshot,
} from './policies/master-security-role-operation.policy';
import type { MasterSecurityMembershipRoleChangeDto } from './dto/master-security-membership-role.dto';

export type MasterSecurityMembershipRoleMutationResult = {
  membershipId: string;
  organizationId: string;
  organizationRoleId: string;
  assignmentId: string;
  membershipVersion: number;
  idempotentReplay: boolean;
  securityOperationId: string;
};

@Injectable()
export class MasterSecurityMembershipRoleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly roleVersionService: OrganizationRoleVersionService,
    private readonly sessionPolicy: IamSessionPolicyService,
    private readonly auditDelivery: MasterAdminAuditDeliveryService,
    private readonly iamAudit: IamAuditService,
  ) {}

  async changeMembershipRole(
    targetUserId: string,
    membershipId: string,
    dto: MasterSecurityMembershipRoleChangeDto,
    actorUserId: string,
    req: MasterSecurityPrivilegedAuditRequest,
  ): Promise<MasterSecurityMembershipRoleMutationResult> {
    const securityOperationId = this.requireSecurityOperationId(dto.idempotencyKey);
    const membership = await this.resolveMembershipForUser(targetUserId, membershipId);
    const orgId = membership.organizationId;

  const assignmentMode =
      dto.assignmentMode ?? OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION;

    const binding: MasterSecurityRoleOperationBinding = {
      domain: MASTER_SECURITY_MEMBERSHIP_ROLE_OPERATION_DOMAIN,
      action: 'MEMBERSHIP_ROLE_CHANGE',
      actorUserId,
      targetUserId,
      organizationId: orgId,
      membershipId,
      payloadFingerprint: buildMembershipRoleChangeFingerprint({
        targetUserId,
        membershipId,
        organizationId: orgId,
        organizationRoleId: dto.organizationRoleId,
        assignmentMode,
        pinnedRoleVersionId: dto.pinnedRoleVersionId ?? null,
        reason: dto.reason ?? null,
      }),
      securityOperationId,
    };

    const role = await this.prisma.organizationRole.findFirst({
      where: {
        id: dto.organizationRoleId,
        organizationId: orgId,
        isActive: true,
      },
    });
    if (!role) {
      throw new BadRequestException({
        code: 'ORGANIZATION_ROLE_NOT_FOUND',
        message: 'Organization role not found or not assignable.',
      });
    }

    let assignedRoleVersionId: string | null = dto.pinnedRoleVersionId ?? null;
    if (assignmentMode === OrganizationRoleAssignmentMode.PINNED_VERSION) {
      if (!assignedRoleVersionId) {
        throw new BadRequestException({
          code: 'PINNED_ROLE_VERSION_REQUIRED',
          message: 'pinnedRoleVersionId is required for PINNED_VERSION',
        });
      }
      const pinned = await this.prisma.organizationRoleVersion.findFirst({
        where: {
          id: assignedRoleVersionId,
          organizationRoleId: dto.organizationRoleId,
          organizationId: orgId,
        },
      });
      if (!pinned) throw new NotFoundException('Pinned role version not found');
      if (pinned.status === OrganizationRoleVersionStatus.RETIRED) {
        throw new BadRequestException({
          code: 'ROLE_VERSION_RETIRED',
          message: 'Cannot assign a retired role version',
        });
      }
    } else if (assignmentMode === OrganizationRoleAssignmentMode.FOLLOW_LATEST_APPROVED_VERSION) {
      const latest = await this.roleVersionService.getLatestApprovedVersion(
        orgId,
        dto.organizationRoleId,
      );
      assignedRoleVersionId = latest?.id ?? null;
    }

    const permissions = normalizeMembershipPermissions(role.permissions);
    const sessionIntentIds: string[] = [];
    const iamOutboxIds: string[] = [];

    const result = await this.prisma.$transaction(async (tx) => {
      const replay = await this.admitOrReplayInTx(tx, binding);
      if (replay) return replay;

      await acquireCanonicalSecurityMutationLocks(tx, {
        organizationIds: [orgId],
        userIds: [targetUserId, actorUserId],
      });
      await assertPrivilegedMasterAdminActorInTx(tx, actorUserId, req);
      await this.assertOrganizationActiveInTx(tx, orgId);
      await this.assertTargetUserActiveInTx(tx, targetUserId);
      await this.assertCentralRoleChangeAdmissionInTx(tx, targetUserId, membershipId);

      const applied = await this.roleVersionService.assignRoleToMembershipInTransaction(tx, {
        orgId,
        membershipId,
        roleId: dto.organizationRoleId,
        actorUserId,
        input: {
          assignmentMode,
          pinnedRoleVersionId: dto.pinnedRoleVersionId,
        },
        role,
        assignedRoleVersionId,
        permissions,
        skipLockAcquisition: true,
      });

      const beforePerms = normalizeMembershipPermissions(applied.before.permissions);
      const afterPerms = permissions;
      const triggers = resolveMembershipSessionTriggers({
        membershipRoleBefore: applied.before.role,
        membershipRoleAfter: applied.membership.role,
        permissionsBefore: beforePerms,
        permissionsAfter: afterPerms,
        stationReduced: false,
        willReceiveUpdate: true,
      });

      const primaryTrigger: IamSessionInvalidationTrigger =
        triggers[0] ?? 'ROLE_UPGRADED';

      const enqueue = await this.sessionPolicy.enqueueInTransactionWithAuthoritativeInvalidation(
        tx,
        {
          eventType: primaryTrigger,
          userId: targetUserId,
          organizationId: orgId,
          membershipId,
          actorUserId,
          metadata: {
            source: 'master-security-membership-role',
            organizationRoleId: dto.organizationRoleId,
            securityOperationId,
          },
          mutationVersion: applied.membership.membershipVersion,
          idempotencyKey: `${securityOperationId}:session`,
        },
      );
      sessionIntentIds.push(...enqueue.intentIds);

      const outbox = await this.iamAudit.enqueueInTransaction(tx, {
        organizationId: orgId,
        idempotencyKey: `ma-role:${securityOperationId}:iam`,
        eventType: UserAccessAuditAction.ROLE_ASSIGNED,
        actorUserId,
        subjectUserId: targetUserId,
        membershipId,
        targetRoleId: dto.organizationRoleId,
        description: 'Master Admin central membership role change',
        before: {
          organizationRoleId: membership.organizationRoleId,
          membershipVersion: membership.membershipVersion,
        },
        after: {
          organizationRoleId: applied.membership.organizationRoleId,
          assignmentId: applied.assignment.id,
          membershipVersion: applied.membership.membershipVersion,
        },
        route: `POST /admin/security/users/${targetUserId}/memberships/${membershipId}/role`,
      });
      iamOutboxIds.push(outbox.id);

      const mutation: MasterSecurityMembershipRoleMutationResult = {
        membershipId,
        organizationId: orgId,
        organizationRoleId: dto.organizationRoleId,
        assignmentId: applied.assignment.id,
        membershipVersion: applied.membership.membershipVersion,
        idempotentReplay: false,
        securityOperationId,
      };

      await this.persistAuthoritativeResultInTransaction(
        tx,
        binding,
        mutation,
        actorUserId,
        req,
      );

      return mutation;
    });

    if (!result.idempotentReplay) {
      await this.sessionPolicy.processIntents(sessionIntentIds);
      await this.iamAudit.processOutboxIds(iamOutboxIds);
    }

    return result;
  }

  async getMembershipRoleAccess(targetUserId: string, membershipId: string) {
    const membership = await this.resolveMembershipForUser(targetUserId, membershipId);
    const orgId = membership.organizationId;

    const [org, user, role, assignments, overrides, effectiveVersion] = await Promise.all([
      this.prisma.organization.findUnique({
        where: { id: orgId },
        select: { id: true, companyName: true, status: true },
      }),
      this.prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, email: true, status: true, platformRole: true },
      }),
      membership.organizationRoleId
        ? this.prisma.organizationRole.findFirst({
            where: { id: membership.organizationRoleId, organizationId: orgId },
          })
        : Promise.resolve(null),
      this.roleVersionService.listAssignmentHistory(orgId, membershipId),
      this.prisma.membershipPermissionOverride.findMany({
        where: { membershipId, organizationId: orgId },
        orderBy: { createdAt: 'desc' },
      }),
      this.roleVersionService.resolveMembershipEffectiveVersion(orgId, membershipId),
    ]);

    if (!org || !user) throw new NotFoundException('Membership context not found');

    const configuredPermissions = normalizeMembershipPermissions(membership.permissions);
    const roleDerivedPermissions = role
      ? normalizeMembershipPermissions(role.permissions)
      : null;

    const usableAccess =
      org.status === OrganizationStatus.ACTIVE &&
      membership.status === MembershipStatus.ACTIVE &&
      user.status === UserStatus.ACTIVE;

    const effectiveAccess = computeEffectiveAccess({
      platformRole: user.platformRole,
      membership: {
        role: membership.role,
        status: membership.status,
        organizationId: orgId,
        organizationRoleId: membership.organizationRoleId,
        permissions: membership.permissions,
        stationScope: membership.stationScope,
        stationIds: membership.stationIds,
        fieldAgentAccess: membership.fieldAgentAccess,
      },
      organizationRole: role
        ? {
            id: role.id,
            permissions: role.permissions,
            membershipRole: role.membershipRole,
            stationScopeDefault: role.stationScopeDefault,
            defaultStationIds: role.defaultStationIds,
            fieldAgentAccessDefault: role.fieldAgentAccessDefault,
          }
        : null,
      resourceContext: { organizationId: orgId },
    });

    const currentAssignment = assignments.find((a) => a.isCurrent) ?? assignments[0] ?? null;

    return {
      targetUserId,
      membershipId,
      organization: {
        id: org.id,
        name: org.companyName,
        status: org.status,
      },
      globalIdentity: {
        id: user.id,
        status: user.status,
        platformRole: user.platformRole,
      },
      membership: {
        id: membership.id,
        status: membership.status,
        membershipRole: membership.role,
        membershipVersion: membership.membershipVersion,
        stationScope: membership.stationScope,
        stationIds: membership.stationIds,
        fieldAgentAccess: membership.fieldAgentAccess,
      },
      organizationRole: role
        ? {
            id: role.id,
            name: role.name,
            membershipRole: role.membershipRole,
            isActive: role.isActive,
            isSystemTemplate: role.isSystemTemplate,
          }
        : null,
      assignment: currentAssignment,
      assignmentHistory: assignments,
      effectiveRoleVersion: effectiveVersion,
      permissions: {
        configured: configuredPermissions,
        roleDerived: roleDerivedPermissions,
        effective: effectiveAccess.effectivePermissions,
        privilegedCapabilities: effectiveAccess.privilegedCapabilities,
        usableAccess,
        membershipActive: effectiveAccess.membershipActive,
        decisionReasons: effectiveAccess.decisionReasons,
      },
      permissionOverrides: overrides.map((o) => ({
        id: o.id,
        moduleKey: o.moduleKey,
        permissionLevel: o.permissionLevel,
        effect: o.effect,
        reason: o.reason,
        expiresAt: o.expiresAt,
      })),
    };
  }

  private requireSecurityOperationId(clientKey: string): string {
    try {
      return resolveSecurityOperationId(clientKey);
    } catch {
      throw new BadRequestException({
        code: 'OPERATION_IDEMPOTENCY_KEY_INVALID',
        message: 'idempotencyKey must be a non-empty string of at least 8 characters.',
      });
    }
  }

  private async resolveMembershipForUser(userId: string, membershipId: string) {
    const membership = await this.prisma.organizationMembership.findUnique({
      where: { id: membershipId },
    });
    if (!membership || membership.userId !== userId) {
      throw new BadRequestException({
        code: 'MEMBERSHIP_USER_MISMATCH',
        message: 'Membership does not belong to the requested user.',
      });
    }
    return membership;
  }

  private async assertOrganizationActiveInTx(
    tx: Pick<Prisma.TransactionClient, 'organization'>,
    organizationId: string,
  ) {
    const org = await tx.organization.findUnique({
      where: { id: organizationId },
      select: { status: true },
    });
    if (!org) throw new NotFoundException('Organization not found');
    if (org.status !== OrganizationStatus.ACTIVE) {
      throw new BadRequestException({
        code: 'ORGANIZATION_NOT_ACTIVE',
        message: 'Organization must be ACTIVE for this operation.',
        organizationStatus: org.status,
      });
    }
  }

  private async assertTargetUserActiveInTx(tx: Prisma.TransactionClient, userId: string) {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { status: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (user.status !== UserStatus.ACTIVE) {
      throw new BadRequestException({
        code: 'GLOBAL_ACCOUNT_NOT_ACTIVE',
        message: 'Global account must be ACTIVE.',
      });
    }
  }

  private async assertCentralRoleChangeAdmissionInTx(
    tx: Prisma.TransactionClient,
    userId: string,
    membershipId: string,
  ) {
    const row = await tx.organizationMembership.findFirst({
      where: { id: membershipId, userId },
      select: { status: true },
    });
    if (!row) throw new NotFoundException('Membership not found');
    if (row.status !== MembershipStatus.ACTIVE) {
      throw new BadRequestException({
        code: 'MEMBERSHIP_ROLE_CHANGE_BLOCKED',
        message: `Role change requires ACTIVE membership (got ${row.status}).`,
        membershipStatus: row.status,
      });
    }
  }

  private async admitOrReplayInTx(
    tx: Prisma.TransactionClient,
    binding: MasterSecurityRoleOperationBinding,
  ): Promise<MasterSecurityMembershipRoleMutationResult | null> {
    await acquireSecurityOperationAdmissionLock(tx, binding.securityOperationId);
    const auditKey = buildMasterSecurityRoleAuditIdempotencyKey(binding.securityOperationId);
    const row = await tx.masterAdminAuditOutbox.findUnique({
      where: { idempotencyKey: auditKey },
    });
    if (!row) return null;
    if (!outboxMatchesRoleOperation(row, binding)) {
      throw new ConflictException({
        code: 'OPERATION_IDEMPOTENCY_CONFLICT',
        message: 'Idempotency key is bound to a different privileged operation.',
      });
    }
    const snap = readRoleOperationResultFromOutbox(row);
    if (!snap) {
      throw new ConflictException({
        code: 'OPERATION_REPLAY_INCOMPLETE',
        message: 'Prior audit exists without a resolvable role operation result.',
      });
    }
    return {
      ...snap,
      idempotentReplay: true,
      securityOperationId: binding.securityOperationId,
    };
  }

  private async persistAuthoritativeResultInTransaction(
    tx: Prisma.TransactionClient,
    binding: MasterSecurityRoleOperationBinding,
    result: MasterSecurityMembershipRoleMutationResult,
    actorUserId: string,
    req: MasterSecurityPrivilegedAuditRequest,
  ): Promise<string> {
    const auditKey = buildMasterSecurityRoleAuditIdempotencyKey(binding.securityOperationId);
    const existing = await tx.masterAdminAuditOutbox.findUnique({
      where: { idempotencyKey: auditKey },
    });
    if (existing) {
      if (!outboxMatchesRoleOperation(existing, binding)) {
        throw new ConflictException({
          code: 'OPERATION_IDEMPOTENCY_CONFLICT',
          message: 'Idempotency key is bound to a different privileged operation.',
        });
      }
      return existing.id;
    }

    const mfa = resolveMfaAuditFields(req as never);
    const roleOperationResult: MasterSecurityRoleOperationResultSnapshot = {
      membershipId: result.membershipId,
      organizationId: result.organizationId,
      organizationRoleId: result.organizationRoleId,
      assignmentId: result.assignmentId,
      membershipVersion: result.membershipVersion,
    };

    const envelope = {
      auditAction: MasterAdminAuditAction.PRIVILEGED_HTTP_MUTATION,
      actorUserId,
      actorPlatformRole: req.user?.platformRole ?? 'MASTER_ADMIN',
      actorPermissions: req.user?.platformPermissions ?? [],
      targetOrganizationId: result.organizationId,
      entityId: result.membershipId,
      description: `Master Admin membership role change (user ${binding.targetUserId})`,
      correlationId: binding.securityOperationId,
      route: `POST /admin/security/users/${binding.targetUserId}/memberships/${binding.membershipId}/role`,
      httpMethod: req.method ?? 'POST',
      httpStatus: 200,
      ipAddress: req.ip ?? req.connection?.remoteAddress,
      userAgent: req.headers?.['user-agent'] as string | undefined,
      mfaStepUpAction: mfa.mfaStepUpAction ?? STEP_UP_ACTION.MASTER_USER_MANAGEMENT,
      mfaAssuranceLevel: mfa.mfaAssuranceLevel,
      metadata: {
        operationBinding: binding,
        roleOperationResult,
        masterSecurityRoleAction: binding.action,
        idempotent: result.idempotentReplay,
      },
    };

    return this.auditDelivery.persistAuthoritativeAuditIntent(
      envelope,
      {
        idempotencyKey: auditKey,
        occurredAt: new Date(),
        auditScope: MasterAdminAuditScope.ORGANIZATION_CONTEXT,
        organizationContextId: result.organizationId,
      },
      tx,
    );
  }
}