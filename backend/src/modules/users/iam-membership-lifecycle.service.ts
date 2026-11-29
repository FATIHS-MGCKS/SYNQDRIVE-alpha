import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MembershipRole,
  MembershipStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { normalizeMembershipPermissions } from '@shared/auth/permission.util';
import { assertNotLastActiveOrgAdmin } from './org-admin-protection.util';
import { IamAuditService } from './iam-audit.service';
import { UserAccessAuditAction } from './user-access-audit.service';
import {
  canJoinMembershipStatus,
  canMoveMembershipStatus,
  canReactivateMembershipStatus,
  canRemoveMembershipStatus,
  canSuspendMembershipStatus,
  diffMembershipPermissions,
  requiresMfaForRole,
  scopeReduced,
} from './iam-membership-lifecycle.policy';
import {
  clearMembershipOverrides,
  detectOwnershipConflicts,
  revokePendingInvitesForEmail,
  revokeUserRefreshTokens,
} from './iam-membership-lifecycle.side-effects';
import { acquireCanonicalSecurityMutationLocks } from '@modules/auth/iam-security-mutation-concurrency';
import { IamSessionPolicyService } from '@modules/auth/iam-session-policy.service';
import { IamMembershipLifecycleNotificationService } from './iam-membership-lifecycle-notification.service';
import type {
  JoinMembershipInput,
  LifecycleMutationResult,
  MembershipRecord,
  MoveMembershipInput,
  MoveMembershipPreview,
  ReactivateMembershipInput,
  RemoveMembershipInput,
  SuspendMembershipInput,
} from './iam-membership-lifecycle.types';

function stationIdsToJson(ids: string[] | null | undefined) {
  if (!ids || ids.length === 0) return Prisma.JsonNull;
  return ids;
}

@Injectable()
export class IamMembershipLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly iamAudit: IamAuditService,
    private readonly notifications: IamMembershipLifecycleNotificationService,
    private readonly sessionPolicy: IamSessionPolicyService,
  ) {}

  async previewMove(
    organizationId: string,
    userId: string,
    input: Omit<MoveMembershipInput, 'idempotencyKey' | 'organizationId' | 'userId'>,
  ): Promise<MoveMembershipPreview> {
    const membership = await this.findMembershipOrThrow(organizationId, userId);
    if (!canMoveMembershipStatus(membership.status)) {
      throw new BadRequestException(`Cannot move membership in status ${membership.status}`);
    }

    const nextPermissions =
      input.permissions !== undefined
        ? input.permissions
        : (normalizeMembershipPermissions(membership.permissions) ?? null);
    const nextRole = input.role ?? membership.role;
    const nextScope = input.stationScope ?? membership.stationScope;
    const nextStationIds =
      input.stationIds !== undefined
        ? input.stationIds
        : Array.isArray(membership.stationIds)
          ? (membership.stationIds as string[])
          : null;

    const permissionChanges = diffMembershipPermissions(
      membership.permissions,
      nextPermissions,
    );

    return {
      membershipId: membership.id,
      currentVersion: membership.membershipVersion,
      nextVersion: membership.membershipVersion + 1,
      permissionChanges,
      scopeChanged:
        membership.stationScope !== nextScope ||
        JSON.stringify(membership.stationIds) !== JSON.stringify(nextStationIds),
      roleChanged: membership.role !== nextRole,
      sessionInvalidationRequired:
        permissionChanges.gained.length > 0 ||
        permissionChanges.lost.length > 0 ||
        membership.role !== nextRole ||
        scopeReduced(
          membership.stationScope,
          membership.stationIds,
          nextScope,
          nextStationIds,
        ),
      mfaRequired: requiresMfaForRole({ role: nextRole, permissions: nextPermissions }),
    };
  }

  async applyJoinInTransaction(
    tx: Prisma.TransactionClient,
    input: JoinMembershipInput,
    existing?: MembershipRecord | null,
  ) {
    const mfaRequired =
      input.mfaRequired ??
      requiresMfaForRole({ role: input.role, permissions: input.permissions ?? null });

    const data = {
      role: input.role,
      organizationRoleId: input.organizationRoleId ?? null,
      roleLabel: input.roleLabel ?? null,
      stationScope: input.stationScope ?? null,
      stationIds: stationIdsToJson(input.stationIds),
      department: input.department ?? null,
      position: input.position ?? null,
      permissions: input.permissions
        ? (input.permissions as unknown as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      fieldAgentAccess: input.fieldAgentAccess ?? false,
      status: MembershipStatus.ACTIVE,
      membershipVersion: existing ? { increment: 1 } : 1,
    };

    const row = existing
      ? await tx.organizationMembership.update({
          where: { id: existing.id },
          data,
        })
      : await tx.organizationMembership.create({
          data: {
            userId: input.userId,
            organizationId: input.organizationId,
            ...data,
            membershipVersion: 1,
          },
        });

    const outbox = await this.iamAudit.enqueueInTransaction(tx, {
      organizationId: input.organizationId,
      idempotencyKey: input.idempotencyKey,
      eventType: UserAccessAuditAction.MEMBERSHIP_JOINED,
      actorUserId: input.actor?.userId,
      subjectUserId: input.userId,
      membershipId: row.id,
      description: `Membership joined via ${input.source}`,
      after: {
        status: row.status,
        role: row.role,
        membershipVersion: row.membershipVersion,
        mfaRequired,
        sessionEligible: !mfaRequired,
      },
      metadata: {
        source: input.source,
        inviteId: input.inviteId ?? null,
      },
      reason: input.reason,
      route: input.actor?.route,
      ipAddress: input.actor?.ipAddress,
      userAgent: input.actor?.userAgent,
    });

    return { row, outboxId: outbox.id, mfaRequired };
  }

  async join(input: JoinMembershipInput): Promise<LifecycleMutationResult> {
    const existing = await this.prisma.organizationMembership.findUnique({
      where: {
        userId_organizationId: {
          userId: input.userId,
          organizationId: input.organizationId,
        },
      },
    });

    if (existing?.status === MembershipStatus.ACTIVE) {
      return this.idempotentResult(existing, input.idempotencyKey);
    }
    if (existing && !canJoinMembershipStatus(existing.status)) {
      throw new BadRequestException(
        `Membership join blocked for status ${existing.status}`,
      );
    }

    const outboxIds: string[] = [];

    const membership = await this.prisma.$transaction(async (tx) => {
      const applied = await this.applyJoinInTransaction(tx, input, existing);
      outboxIds.push(applied.outboxId);
      return applied.row;
    });

    await this.iamAudit.processOutboxIds(outboxIds);
    const result: LifecycleMutationResult = {
      membershipId: membership.id,
      status: membership.status,
      membershipVersion: membership.membershipVersion,
      outboxIds,
      sessionsRevoked: 0,
      invitesRevoked: 0,
      overridesCleared: 0,
      ownershipConflicts: [],
      idempotent: false,
    };

    await this.notifications.notifyAfterCommit({
      organizationId: input.organizationId,
      userId: input.userId,
      event: 'joined',
      result,
      description: 'Benutzer ist der Organisation beigetreten',
    });

    return result;
  }

  async move(input: MoveMembershipInput): Promise<LifecycleMutationResult> {
    const preview = await this.previewMove(input.organizationId, input.userId, input);
    const membership = await this.findMembershipOrThrow(input.organizationId, input.userId);

    if (input.role !== undefined && input.role !== membership.role) {
      if (membership.role === MembershipRole.ORG_ADMIN) {
        await assertNotLastActiveOrgAdmin(this.prisma, input.organizationId, input.userId);
      }
    }

    const outboxIds: string[] = [];
    const sessionIntentIds: string[] = [];
    let sessionsRevoked = 0;

    const updated = await this.prisma.$transaction(async (tx) => {
      await acquireCanonicalSecurityMutationLocks(tx, {
        organizationIds: [input.organizationId],
        userIds: [input.userId],
      });

      const row = await tx.organizationMembership.update({
        where: { id: membership.id },
        data: {
          ...(input.role !== undefined ? { role: input.role } : {}),
          ...(input.organizationRoleId !== undefined
            ? { organizationRoleId: input.organizationRoleId }
            : {}),
          ...(input.roleLabel !== undefined ? { roleLabel: input.roleLabel } : {}),
          ...(input.stationScope !== undefined || input.stationIds !== undefined
            ? {
                stationScope: input.stationScope ?? membership.stationScope,
                stationIds: stationIdsToJson(
                  input.stationIds ??
                    (Array.isArray(membership.stationIds)
                      ? (membership.stationIds as string[])
                      : null),
                ),
              }
            : {}),
          ...(input.permissions !== undefined
            ? {
                permissions: input.permissions
                  ? (input.permissions as unknown as Prisma.InputJsonValue)
                  : Prisma.JsonNull,
              }
            : {}),
          ...(input.fieldAgentAccess !== undefined
            ? { fieldAgentAccess: input.fieldAgentAccess }
            : {}),
          membershipVersion: { increment: 1 },
        },
      });

      if (preview.sessionInvalidationRequired) {
        const eventType =
          preview.permissionChanges.lost.length > 0 ? 'PERMISSION_REVOKED' : 'ROLE_UPGRADED';
        const enqueued = await this.sessionPolicy.enqueueInTransactionWithAuthoritativeInvalidation(
          tx,
          {
            eventType,
            userId: input.userId,
            organizationId: input.organizationId,
            membershipId: row.id,
            actorUserId: input.actor?.userId,
            idempotencyKey: `${input.idempotencyKey}:session`,
            mutationVersion: row.membershipVersion,
          },
        );
        sessionIntentIds.push(...enqueued.intentIds);
        sessionsRevoked = enqueued.revokedTokenCount;
      }

      const outbox = await this.iamAudit.enqueueInTransaction(tx, {
        organizationId: input.organizationId,
        idempotencyKey: input.idempotencyKey,
        eventType: UserAccessAuditAction.MEMBERSHIP_MOVED,
        actorUserId: input.actor?.userId,
        subjectUserId: input.userId,
        membershipId: row.id,
        description: 'Membership access changed (mover)',
        before: {
          role: membership.role,
          permissions: membership.permissions,
          stationScope: membership.stationScope,
          membershipVersion: membership.membershipVersion,
        },
        after: {
          role: row.role,
          permissions: row.permissions,
          stationScope: row.stationScope,
          membershipVersion: row.membershipVersion,
          permissionGain: preview.permissionChanges.gained,
          permissionLoss: preview.permissionChanges.lost,
          sessionsRevoked,
        },
        reason: input.reason,
        route: input.actor?.route,
        ipAddress: input.actor?.ipAddress,
        userAgent: input.actor?.userAgent,
        level: preview.permissionChanges.lost.length > 0 ? 'WARN' : 'INFO',
      });
      outboxIds.push(outbox.id);
      return row;
    });

    if (sessionIntentIds.length > 0) {
      await this.sessionPolicy.processIntents(sessionIntentIds);
    }
    await this.iamAudit.processOutboxIds(outboxIds);
    const result: LifecycleMutationResult = {
      membershipId: updated.id,
      status: updated.status,
      membershipVersion: updated.membershipVersion,
      outboxIds,
      sessionsRevoked,
      invitesRevoked: 0,
      overridesCleared: 0,
      ownershipConflicts: [],
      idempotent: false,
    };

    await this.notifications.notifyAfterCommit({
      organizationId: input.organizationId,
      userId: input.userId,
      event: 'moved',
      result,
      description: 'Mitgliedschafts-Zugriff geändert',
      level: preview.permissionChanges.lost.length > 0 ? 'WARN' : 'INFO',
    });

    return result;
  }

  async suspend(input: SuspendMembershipInput): Promise<LifecycleMutationResult> {
    const membership = await this.findMembershipOrThrow(input.organizationId, input.userId);
    if (!canSuspendMembershipStatus(membership.status)) {
      throw new BadRequestException(`Cannot suspend membership in status ${membership.status}`);
    }
    return this.executeLeaver({
      ...input,
      targetStatus: MembershipStatus.SUSPENDED,
      auditAction: UserAccessAuditAction.MEMBERSHIP_SUSPENDED,
      event: 'suspended',
      description: 'Mitgliedschaft suspendiert',
    });
  }

  async remove(input: RemoveMembershipInput): Promise<LifecycleMutationResult> {
    const membership = await this.findMembershipOrThrow(input.organizationId, input.userId);
    if (!canRemoveMembershipStatus(membership.status)) {
      throw new BadRequestException(`Cannot remove membership in status ${membership.status}`);
    }

    const ownershipConflicts = await detectOwnershipConflicts(
      this.prisma,
      input.organizationId,
      input.userId,
    );
    if (ownershipConflicts.length > 0 && !input.force) {
      throw new BadRequestException({
        code: 'MEMBERSHIP_OWNERSHIP_CONFLICT',
        message: 'Membership cannot be removed while ownership conflicts exist',
        conflicts: ownershipConflicts,
      });
    }

    return this.executeLeaver({
      ...input,
      targetStatus: MembershipStatus.REMOVED,
      auditAction: UserAccessAuditAction.MEMBERSHIP_REMOVED,
      event: 'removed',
      description: 'Mitgliedschaft entfernt (leaver)',
      ownershipConflicts,
    });
  }

  async reactivate(input: ReactivateMembershipInput): Promise<LifecycleMutationResult> {
    const outboxIds: string[] = [];
    let applied: Awaited<ReturnType<IamMembershipLifecycleService['applyReactivateInTransaction']>>;

    await this.prisma.$transaction(async (tx) => {
      await acquireCanonicalSecurityMutationLocks(tx, {
        organizationIds: [input.organizationId],
        userIds: [input.userId],
      });
      const fresh = await tx.organizationMembership.findFirst({
        where: { organizationId: input.organizationId, userId: input.userId },
      });
      if (!fresh || !canReactivateMembershipStatus(fresh.status)) {
        throw new BadRequestException(
          `Cannot reactivate membership in status ${fresh?.status ?? 'missing'}`,
        );
      }
      applied = await this.applyReactivateInTransaction(tx, {
        ...input,
        membershipId: fresh.id,
        skipLockAcquisition: true,
      });
      outboxIds.push(...applied.iamOutboxIds);
    });

    await this.iamAudit.processOutboxIds(outboxIds);
    const result: LifecycleMutationResult = {
      membershipId: applied!.membershipId,
      status: applied!.status,
      membershipVersion: applied!.membershipVersion,
      outboxIds,
      sessionsRevoked: 0,
      invitesRevoked: 0,
      overridesCleared: 0,
      ownershipConflicts: [],
      idempotent: false,
    };

    await this.notifications.notifyAfterCommit({
      organizationId: input.organizationId,
      userId: input.userId,
      event: 'reactivated',
      result,
      description: 'Mitgliedschaft reaktiviert',
      level: 'WARN',
    });

    return result;
  }

  /** Transaction-aware leaver mutation (suspend/remove). Caller may already hold canonical locks. */
  async applyLeaverInTransaction(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string;
      userId: string;
      userEmail: string;
      idempotencyKey: string;
      actor?: SuspendMembershipInput['actor'];
      reason?: string;
      targetStatus: MembershipStatus;
      auditAction: (typeof UserAccessAuditAction)[keyof typeof UserAccessAuditAction];
      description: string;
      ownershipConflicts?: Awaited<ReturnType<typeof detectOwnershipConflicts>>;
      skipLockAcquisition?: boolean;
    },
  ) {
    if (!input.skipLockAcquisition) {
      await acquireCanonicalSecurityMutationLocks(tx, {
        organizationIds: [input.organizationId],
        userIds: [input.userId],
      });
    }

    const fresh = await tx.organizationMembership.findFirst({
      where: { organizationId: input.organizationId, userId: input.userId },
    });
    if (
      !fresh ||
      (input.targetStatus === MembershipStatus.SUSPENDED &&
        !canSuspendMembershipStatus(fresh.status)) ||
      (input.targetStatus === MembershipStatus.REMOVED &&
        !canRemoveMembershipStatus(fresh.status))
    ) {
      throw new BadRequestException(`Cannot apply leaver from status ${fresh?.status}`);
    }
    await assertNotLastActiveOrgAdmin(tx, input.organizationId, input.userId);

    const row = await tx.organizationMembership.update({
      where: { id: fresh.id },
      data: {
        status: input.targetStatus,
        membershipVersion: { increment: 1 },
      },
    });

    const eventType =
      input.targetStatus === MembershipStatus.SUSPENDED
        ? 'MEMBERSHIP_SUSPENDED'
        : 'MEMBERSHIP_REMOVED';
    const enqueued = await this.sessionPolicy.enqueueInTransactionWithAuthoritativeInvalidation(
      tx,
      {
        eventType,
        userId: input.userId,
        organizationId: input.organizationId,
        membershipId: row.id,
        actorUserId: input.actor?.userId,
        idempotencyKey: `${input.idempotencyKey}:session`,
        mutationVersion: row.membershipVersion,
      },
    );
    const invitesRevoked = await revokePendingInvitesForEmail(
      tx,
      input.organizationId,
      input.userEmail,
    );
    const overridesCleared = await clearMembershipOverrides(
      tx,
      input.organizationId,
      input.userId,
    );
    const ownershipConflicts = input.ownershipConflicts ?? [];

    const outbox = await this.iamAudit.enqueueInTransaction(tx, {
      organizationId: input.organizationId,
      idempotencyKey: input.idempotencyKey,
      eventType: input.auditAction,
      actorUserId: input.actor?.userId,
      subjectUserId: input.userId,
      membershipId: row.id,
      description: input.description,
      before: {
        status: fresh.status,
        role: fresh.role,
        membershipVersion: fresh.membershipVersion,
      },
      after: {
        status: row.status,
        membershipVersion: row.membershipVersion,
        sessionsRevoked: enqueued.revokedTokenCount,
        invitesRevoked,
        overridesCleared,
        ownershipConflicts,
      },
      reason: input.reason,
      route: input.actor?.route,
      ipAddress: input.actor?.ipAddress,
      userAgent: input.actor?.userAgent,
      level: 'WARN',
    });

    return {
      membershipId: row.id,
      status: row.status,
      membershipVersion: row.membershipVersion,
      iamOutboxIds: [outbox.id],
      sessionIntentIds: enqueued.intentIds,
      sessionsRevoked: enqueued.revokedTokenCount,
      invitesRevoked,
      overridesCleared,
      ownershipConflicts,
    };
  }

  /** Transaction-aware explicit reactivation with fresh membership read under lock. */
  async applyReactivateInTransaction(
    tx: Prisma.TransactionClient,
    input: ReactivateMembershipInput & {
      membershipId: string;
      skipLockAcquisition?: boolean;
      preferFreshRoleFields?: boolean;
    },
  ) {
    if (!input.skipLockAcquisition) {
      await acquireCanonicalSecurityMutationLocks(tx, {
        organizationIds: [input.organizationId],
        userIds: [input.userId],
      });
    }

    const fresh = await tx.organizationMembership.findUnique({
      where: { id: input.membershipId },
    });
    if (
      !fresh ||
      fresh.userId !== input.userId ||
      fresh.organizationId !== input.organizationId
    ) {
      throw new NotFoundException('Membership not found');
    }
    if (!canReactivateMembershipStatus(fresh.status)) {
      throw new BadRequestException(
        `Cannot reactivate membership in status ${fresh.status}`,
      );
    }

    const role = input.preferFreshRoleFields ? fresh.role : input.role;
    const organizationRoleId = input.preferFreshRoleFields
      ? fresh.organizationRoleId
      : (input.organizationRoleId ?? null);
    const roleLabel = input.preferFreshRoleFields
      ? fresh.roleLabel
      : (input.roleLabel ?? null);
    const stationScope = input.preferFreshRoleFields
      ? fresh.stationScope
      : (input.stationScope ?? null);
    const stationIds = input.preferFreshRoleFields
      ? Array.isArray(fresh.stationIds)
        ? (fresh.stationIds as string[])
        : null
      : (input.stationIds ?? null);
    const permissions = input.preferFreshRoleFields
      ? normalizeMembershipPermissions(fresh.permissions)
      : (input.permissions ?? null);
    const fieldAgentAccess = input.preferFreshRoleFields
      ? fresh.fieldAgentAccess
      : (input.fieldAgentAccess ?? false);

    const mfaRequired =
      input.mfaRequired ??
      requiresMfaForRole({ role, permissions: permissions ?? null });

    const row = await tx.organizationMembership.update({
      where: { id: fresh.id },
      data: {
        role,
        organizationRoleId,
        roleLabel,
        stationScope,
        stationIds: stationIdsToJson(stationIds),
        permissions: permissions
          ? (permissions as unknown as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        fieldAgentAccess,
        status: MembershipStatus.ACTIVE,
        membershipVersion: { increment: 1 },
      },
    });

    const outbox = await this.iamAudit.enqueueInTransaction(tx, {
      organizationId: input.organizationId,
      idempotencyKey: input.idempotencyKey,
      eventType: UserAccessAuditAction.MEMBERSHIP_REACTIVATED,
      actorUserId: input.actor?.userId,
      subjectUserId: input.userId,
      membershipId: row.id,
      description: 'Mitgliedschaft explizit reaktiviert',
      before: {
        status: fresh.status,
        role: fresh.role,
        membershipVersion: fresh.membershipVersion,
      },
      after: {
        status: row.status,
        role: row.role,
        membershipVersion: row.membershipVersion,
        mfaRequired,
        explicitRoleAssignment: !input.preferFreshRoleFields,
      },
      reason: input.reason,
      route: input.actor?.route,
      ipAddress: input.actor?.ipAddress,
      userAgent: input.actor?.userAgent,
      level: 'WARN',
    });

    return {
      membershipId: row.id,
      status: row.status,
      membershipVersion: row.membershipVersion,
      iamOutboxIds: [outbox.id],
      sessionIntentIds: [] as string[],
      sessionsRevoked: 0,
      invitesRevoked: 0,
      overridesCleared: 0,
      ownershipConflicts: [] as Awaited<ReturnType<typeof detectOwnershipConflicts>>,
    };
  }

  async commitLifecycleSideEffects(input: {
    sessionIntentIds?: string[];
    iamOutboxIds?: string[];
    notification?: {
      organizationId: string;
      userId: string;
      event: 'joined' | 'moved' | 'suspended' | 'removed' | 'reactivated';
      result: LifecycleMutationResult;
      description: string;
      level?: 'WARN' | 'INFO';
    };
  }) {
    if (input.sessionIntentIds?.length) {
      await this.sessionPolicy.processIntents(input.sessionIntentIds);
    }
    if (input.iamOutboxIds?.length) {
      await this.iamAudit.processOutboxIds(input.iamOutboxIds);
    }
    if (input.notification) {
      await this.notifications.notifyAfterCommit(input.notification);
    }
  }

  private async executeLeaver(input: {
    organizationId: string;
    userId: string;
    idempotencyKey: string;
    actor?: SuspendMembershipInput['actor'];
    reason?: string;
    targetStatus: MembershipStatus;
    auditAction: (typeof UserAccessAuditAction)[keyof typeof UserAccessAuditAction];
    event: 'suspended' | 'removed';
    description: string;
    ownershipConflicts?: Awaited<ReturnType<typeof detectOwnershipConflicts>>;
  }): Promise<LifecycleMutationResult> {
    await this.findMembershipOrThrow(input.organizationId, input.userId);
    const user = await this.prisma.user.findUnique({
      where: { id: input.userId },
      select: { email: true },
    });
    if (!user) throw new NotFoundException('User not found');

    const ownershipConflicts =
      input.ownershipConflicts ??
      (await detectOwnershipConflicts(this.prisma, input.organizationId, input.userId));

    let applied: Awaited<ReturnType<IamMembershipLifecycleService['applyLeaverInTransaction']>>;
    await this.prisma.$transaction(async (tx) => {
      applied = await this.applyLeaverInTransaction(tx, {
        organizationId: input.organizationId,
        userId: input.userId,
        userEmail: user.email,
        idempotencyKey: input.idempotencyKey,
        actor: input.actor,
        reason: input.reason,
        targetStatus: input.targetStatus,
        auditAction: input.auditAction,
        description: input.description,
        ownershipConflicts,
      });
    });

    const result: LifecycleMutationResult = {
      membershipId: applied!.membershipId,
      status: applied!.status,
      membershipVersion: applied!.membershipVersion,
      outboxIds: applied!.iamOutboxIds,
      sessionsRevoked: applied!.sessionsRevoked,
      invitesRevoked: applied!.invitesRevoked,
      overridesCleared: applied!.overridesCleared,
      ownershipConflicts: applied!.ownershipConflicts,
      idempotent: false,
    };

    await this.commitLifecycleSideEffects({
      sessionIntentIds: applied!.sessionIntentIds,
      iamOutboxIds: applied!.iamOutboxIds,
      notification: {
        organizationId: input.organizationId,
        userId: input.userId,
        event: input.event,
        result,
        description: input.description,
        level: 'WARN',
      },
    });

    return result;
  }

  private async findMembershipOrThrow(
    organizationId: string,
    userId: string,
  ): Promise<MembershipRecord> {
    const membership = await this.prisma.organizationMembership.findFirst({
      where: { organizationId, userId },
    });
    if (!membership) {
      throw new NotFoundException('Membership not found');
    }
    return membership;
  }

  private async idempotentResult(
    membership: MembershipRecord,
    idempotencyKey: string,
  ): Promise<LifecycleMutationResult> {
    const existingOutbox = await this.prisma.iamAuditOutbox.findUnique({
      where: { idempotencyKey },
    });

    return {
      membershipId: membership.id,
      status: membership.status,
      membershipVersion: membership.membershipVersion,
      outboxIds: existingOutbox ? [existingOutbox.id] : [],
      sessionsRevoked: 0,
      invitesRevoked: 0,
      overridesCleared: 0,
      ownershipConflicts: [],
      idempotent: true,
    };
  }
}
