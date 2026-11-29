import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MembershipRole,
  MembershipStatus,
  OrganizationStatus,
  Prisma,
  UserPlatformRole,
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
import { IamMembershipLifecycleService } from '@modules/users/iam-membership-lifecycle.service';
import { OrganizationInviteService } from '@modules/users/organization-invite.service';
import { OrganizationRoleService } from '@modules/users/organization-role.service';
import { IamAuditService } from '@modules/users/iam-audit.service';
import {
  canReactivateMembershipStatus,
  canRemoveMembershipStatus,
  canSuspendMembershipStatus,
} from '@modules/users/iam-membership-lifecycle.policy';
import { detectOwnershipConflicts } from '@modules/users/iam-membership-lifecycle.side-effects';
import { UserAccessAuditAction } from '@modules/users/user-access-audit.service';
import { normalizeMembershipPermissions } from '@shared/auth/permission.util';
import {
  buildMasterSecurityMembershipAuditIdempotencyKey,
  buildMembershipAssignFingerprint,
  buildMembershipInviteFingerprint,
  buildMembershipScopedFingerprint,
  MASTER_SECURITY_MEMBERSHIP_OPERATION_DOMAIN,
  type MasterSecurityMembershipOperationAction,
  type MasterSecurityMembershipOperationBinding,
  outboxMatchesMembershipOperation,
  readMembershipResultFromOutbox,
  resolveSecurityOperationId,
} from './policies/master-security-membership-operation.policy';
import type {
  MasterSecurityMembershipAssignDto,
  MasterSecurityMembershipInviteDto,
  MasterSecurityMembershipScopedDto,
} from './dto/master-security-membership.dto';

export type MasterSecurityMembershipAuditRequest = {
  user?: {
    id?: string;
    platformRole?: string;
    platformPermissions?: string[];
    /** Admitted security generation from HTTP guards / privileged session (re-checked in-tx). */
    securityVersion?: number;
    sessionVersion?: number;
    /** Admitted refresh-token family from UserAccessAuthorityService (re-checked in-tx). */
    tokenFamily?: string;
  };
  method?: string;
  ip?: string;
  connection?: { remoteAddress?: string };
  headers?: Record<string, string | string[] | undefined>;
};

export type MasterSecurityMembershipMutationResult = {
  membershipId: string | null;
  organizationId: string;
  status: MembershipStatus;
  idempotentReplay: boolean;
  securityOperationId: string;
  inviteId?: string | null;
};

@Injectable()
export class MasterSecurityMembershipService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly lifecycle: IamMembershipLifecycleService,
    private readonly inviteService: OrganizationInviteService,
    private readonly roleService: OrganizationRoleService,
    private readonly auditDelivery: MasterAdminAuditDeliveryService,
    private readonly iamAudit: IamAuditService,
  ) {}

  async assignMembership(
    targetUserId: string,
    dto: MasterSecurityMembershipAssignDto,
    actorUserId: string,
    req: MasterSecurityMembershipAuditRequest,
  ): Promise<MasterSecurityMembershipMutationResult> {
    const securityOperationId = this.requireSecurityOperationId(dto.idempotencyKey);
  await this.assertNoPlatformEscalation(targetUserId);
    const binding = this.buildAssignBinding(targetUserId, dto, actorUserId, securityOperationId);

    const iamOutboxIds: string[] = [];
    const txn = await this.prisma.$transaction(async (tx) => {
      const replay = await this.admitOrReplayPrivilegedOperation(tx, binding);
      if (replay) return replay;

      await acquireCanonicalSecurityMutationLocks(tx, {
        organizationIds: [dto.organizationId],
        userIds: [targetUserId, actorUserId],
      });
      await this.assertPrivilegedActorInTx(tx, actorUserId, req);
      await this.assertOrganizationActiveForGrantInTx(tx, dto.organizationId);
      await this.assertTargetUserActiveInTx(tx, targetUserId);

      await this.roleService.ensureDefaultRoles(dto.organizationId, actorUserId, tx);

      const orgRole = dto.organizationRoleId
        ? await this.assertOrganizationRoleInTx(tx, dto.organizationId, dto.organizationRoleId)
        : null;

      const existing = await tx.organizationMembership.findUnique({
        where: {
          userId_organizationId: {
            userId: targetUserId,
            organizationId: dto.organizationId,
          },
        },
      });

      this.assertCentralDirectAssignmentAdmission(existing);

      const joinInput = {
        organizationId: dto.organizationId,
        userId: targetUserId,
        idempotencyKey: `ma-assign:${securityOperationId}`,
        role: orgRole?.membershipRole ?? dto.membershipRole,
        organizationRoleId: dto.organizationRoleId ?? null,
        roleLabel: orgRole?.name ?? null,
        permissions: orgRole
          ? normalizeMembershipPermissions(orgRole.permissions)
          : null,
        fieldAgentAccess: orgRole?.fieldAgentAccessDefault ?? false,
        actor: {
          userId: actorUserId,
          route: 'POST /admin/security/users/:userId/memberships/assign',
        },
        reason: dto.reason ?? 'Master Admin direct assignment',
        source: 'provisioning' as const,
      };

      const applied = await this.lifecycle.applyJoinInTransaction(tx, joinInput, existing);
      iamOutboxIds.push(applied.outboxId);

      const result: MasterSecurityMembershipMutationResult = {
        membershipId: applied.row.id,
        organizationId: dto.organizationId,
        status: applied.row.status,
        idempotentReplay: false,
        securityOperationId,
      };

      await this.persistAuthoritativeResultInTransaction(
        tx,
        binding,
        result,
        actorUserId,
        req,
        'MEMBERSHIP_ASSIGN',
      );
      return result;
    });

    if (iamOutboxIds.length > 0 && !txn.idempotentReplay && txn.membershipId) {
      const row = await this.prisma.organizationMembership.findUniqueOrThrow({
        where: { id: txn.membershipId },
      });
      await this.lifecycle.commitLifecycleSideEffects({
        iamOutboxIds,
        notification: {
          organizationId: dto.organizationId,
          userId: targetUserId,
          event: 'joined',
          result: {
            membershipId: row.id,
            status: row.status,
            membershipVersion: row.membershipVersion,
            outboxIds: iamOutboxIds,
            sessionsRevoked: 0,
            invitesRevoked: 0,
            overridesCleared: 0,
            ownershipConflicts: [],
            idempotent: false,
          },
          description: 'Benutzer ist der Organisation beigetreten',
        },
      });
    } else if (iamOutboxIds.length > 0) {
      await this.iamAudit.processOutboxIds(iamOutboxIds);
    }
    return txn;
  }

  async inviteMembership(
    targetUserId: string,
    dto: MasterSecurityMembershipInviteDto,
    actorUserId: string,
    req: MasterSecurityMembershipAuditRequest,
  ): Promise<MasterSecurityMembershipMutationResult> {
    const securityOperationId = this.requireSecurityOperationId(dto.idempotencyKey);
    await this.assertNoPlatformEscalation(targetUserId);
    const membershipRole = dto.membershipRole ?? MembershipRole.WORKER;
    const binding = this.buildInviteBinding(
      targetUserId,
      dto,
      actorUserId,
      securityOperationId,
      membershipRole,
    );

    let iamAuditOutboxId: string | undefined;
    const result = await this.prisma.$transaction(async (tx) => {
      const replay = await this.admitOrReplayPrivilegedOperation(tx, binding);
      if (replay) return replay;

      await acquireCanonicalSecurityMutationLocks(tx, {
        organizationIds: [dto.organizationId],
        userIds: [targetUserId, actorUserId],
      });
      await this.assertPrivilegedActorInTx(tx, actorUserId, req);
      await this.assertOrganizationActiveForGrantInTx(tx, dto.organizationId);
      const user = await this.assertTargetUserActiveInTx(tx, targetUserId);

      if (dto.organizationRoleId) {
        await this.assertOrganizationRoleInTx(tx, dto.organizationId, dto.organizationRoleId);
      }

      await this.roleService.ensureDefaultRoles(dto.organizationId, actorUserId, tx);

      const invitePersisted = await this.inviteService.persistNewInviteInTransaction(
        tx,
        dto.organizationId,
        {
          email: user.email,
          membershipRole,
          organizationRoleId: dto.organizationRoleId,
        },
        actorUserId,
        { platformRole: 'MASTER_ADMIN', id: actorUserId },
        { skipManagePermissionCheck: true, provisionedUserId: targetUserId },
      );

      const membership = await tx.organizationMembership.findFirst({
        where: {
          userId: targetUserId,
          organizationId: dto.organizationId,
          status: { not: MembershipStatus.REMOVED },
        },
        orderBy: { updatedAt: 'desc' },
      });

      const mutation: MasterSecurityMembershipMutationResult = {
        membershipId: membership?.id ?? null,
        organizationId: dto.organizationId,
        status: membership?.status ?? MembershipStatus.INVITED,
        idempotentReplay: false,
        securityOperationId,
        inviteId: invitePersisted.inviteId,
      };

      await this.persistAuthoritativeResultInTransaction(
        tx,
        binding,
        mutation,
        actorUserId,
        req,
        'MEMBERSHIP_INVITE',
      );

      iamAuditOutboxId = invitePersisted.iamAuditOutboxId;
      return mutation;
    });

    if (iamAuditOutboxId) {
      await this.iamAudit.processOutboxIds([iamAuditOutboxId]);
    }
    if (result.inviteId) {
      await this.inviteService.ensureInviteDeliveryContinuity(
        dto.organizationId,
        result.inviteId,
        actorUserId,
      );
    }
    return result;
  }

  async suspendMembership(
    targetUserId: string,
    membershipId: string,
    dto: MasterSecurityMembershipScopedDto,
    actorUserId: string,
    req: MasterSecurityMembershipAuditRequest,
  ): Promise<MasterSecurityMembershipMutationResult> {
    const membership = await this.resolveMembershipForUser(targetUserId, membershipId);
    return this.runScopedLifecycleAction({
      action: 'MEMBERSHIP_SUSPEND',
      targetUserId,
      membership,
      dto,
      actorUserId,
      req,
    });
  }

  async reactivateMembership(
    targetUserId: string,
    membershipId: string,
    dto: MasterSecurityMembershipScopedDto,
    actorUserId: string,
    req: MasterSecurityMembershipAuditRequest,
  ): Promise<MasterSecurityMembershipMutationResult> {
    const membership = await this.resolveMembershipForUser(targetUserId, membershipId);
    return this.runScopedLifecycleAction({
      action: 'MEMBERSHIP_REACTIVATE',
      targetUserId,
      membership,
      dto,
      actorUserId,
      req,
    });
  }

  async removeMembership(
    targetUserId: string,
    membershipId: string,
    dto: MasterSecurityMembershipScopedDto,
    actorUserId: string,
    req: MasterSecurityMembershipAuditRequest,
  ): Promise<MasterSecurityMembershipMutationResult> {
    const membership = await this.resolveMembershipForUser(targetUserId, membershipId);
    const userEmail =
      (
        await this.prisma.user.findUnique({
          where: { id: targetUserId },
          select: { email: true },
        })
      )?.email ?? '';
    return this.runScopedLifecycleAction({
      action: 'MEMBERSHIP_REMOVE',
      targetUserId,
      membership,
      dto,
      actorUserId,
      req,
      removeContext: { userEmail },
    });
  }

  private async assertPrivilegedActorInTx(
    tx: Prisma.TransactionClient,
    actorUserId: string,
    req?: MasterSecurityMembershipAuditRequest,
  ) {
    const actor = await tx.user.findUnique({
      where: { id: actorUserId },
      select: {
        id: true,
        status: true,
        platformRole: true,
        securityVersion: true,
        sessionVersion: true,
      },
    });
    if (!actor) {
      throw new BadRequestException({
        code: 'PRIVILEGED_ACTOR_NOT_FOUND',
        message: 'Actor user not found.',
      });
    }
    if (actor.status !== UserStatus.ACTIVE) {
      throw new BadRequestException({
        code: 'PRIVILEGED_ACTOR_NOT_ACTIVE',
        message: 'Actor global account must be ACTIVE.',
      });
    }
    if (actor.platformRole !== UserPlatformRole.MASTER_ADMIN) {
      throw new BadRequestException({
        code: 'PRIVILEGED_ACTOR_ROLE_DENIED',
        message: 'Membership management requires MASTER_ADMIN.',
      });
    }
    const admitted = req?.user;
    if (admitted?.id && admitted.id === actorUserId) {
      const tokenFamily =
        typeof admitted.tokenFamily === 'string' ? admitted.tokenFamily.trim() : '';
      if (!tokenFamily) {
        throw new BadRequestException({
          code: 'PRIVILEGED_ACTOR_SESSION_BINDING_REQUIRED',
          message: 'Privileged mutation requires admitted token family binding.',
        });
      }
      if (
        admitted.securityVersion != null &&
        admitted.securityVersion !== actor.securityVersion
      ) {
        throw new BadRequestException({
          code: 'PRIVILEGED_ACTOR_SECURITY_STALE',
          message: 'Privileged security generation no longer matches authoritative actor state.',
        });
      }
      if (
        admitted.sessionVersion != null &&
        admitted.sessionVersion !== actor.sessionVersion
      ) {
        throw new BadRequestException({
          code: 'PRIVILEGED_ACTOR_SESSION_STALE',
          message: 'Privileged session generation no longer matches authoritative actor state.',
        });
      }
      const activeRefresh = await tx.refreshToken.findFirst({
        where: {
          userId: actorUserId,
          family: tokenFamily,
          revokedAt: null,
          expiresAt: { gt: new Date() },
          replacedBy: null,
        },
        select: { id: true },
      });
      if (!activeRefresh) {
        throw new BadRequestException({
          code: 'PRIVILEGED_ACTOR_TOKEN_FAMILY_REVOKED',
          message: 'Privileged session family is no longer authorized.',
        });
      }
    }
  }

  private assertCentralDirectAssignmentAdmission(
    existing: {
      id: string;
      status: MembershipStatus;
    } | null,
  ) {
    if (!existing) return;
    switch (existing.status) {
      case MembershipStatus.ACTIVE:
        throw new ConflictException({
          code: 'MEMBERSHIP_ALREADY_ACTIVE',
          message: 'Target user already has an active membership in this organization.',
          membershipId: existing.id,
        });
      case MembershipStatus.INVITED:
        throw new BadRequestException({
          code: 'MEMBERSHIP_INVITE_PENDING',
          message: 'Direct assignment not allowed while an invitation is pending. Use invitation acceptance.',
          membershipStatus: existing.status,
        });
      case MembershipStatus.REACTIVATION_REQUIRED:
        throw new BadRequestException({
          code: 'MEMBERSHIP_REACTIVATION_REQUIRED',
          message: 'Direct assignment not allowed. Use explicit reactivation.',
          membershipStatus: existing.status,
        });
      case MembershipStatus.REMOVED:
        throw new BadRequestException({
          code: 'MEMBERSHIP_REMOVED_ISOLATION',
          message: 'Removed membership isolation must be preserved. Use the designated re-add policy.',
          membershipStatus: existing.status,
        });
      case MembershipStatus.SUSPENDED:
      case MembershipStatus.OFFBOARDING:
        throw new BadRequestException({
          code: 'MEMBERSHIP_ASSIGN_BLOCKED',
          message: `Direct assignment not allowed from membership status ${existing.status}. Use explicit reactivation or invitation.`,
          membershipStatus: existing.status,
        });
      default:
        throw new BadRequestException({
          code: 'MEMBERSHIP_ASSIGN_BLOCKED',
          message: `Direct assignment not allowed from membership status ${existing.status}.`,
          membershipStatus: existing.status,
        });
    }
  }

  private async runScopedLifecycleAction(input: {
    action: MasterSecurityMembershipOperationAction;
    targetUserId: string;
    membership: {
      id: string;
      organizationId: string;
      role: MembershipRole;
      status: MembershipStatus;
    };
    dto: MasterSecurityMembershipScopedDto;
    actorUserId: string;
    req: MasterSecurityMembershipAuditRequest;
    removeContext?: {
      userEmail: string;
    };
  }): Promise<MasterSecurityMembershipMutationResult> {
    const securityOperationId = this.requireSecurityOperationId(input.dto.idempotencyKey);
    const binding = this.buildScopedBinding(
      input.action,
      input.targetUserId,
      input.membership,
      input.dto,
      input.actorUserId,
      securityOperationId,
    );

    const postCommit: {
      sessionIntentIds: string[];
      iamOutboxIds: string[];
      maOutboxId?: string;
      notification?: Parameters<IamMembershipLifecycleService['commitLifecycleSideEffects']>[0]['notification'];
    } = { sessionIntentIds: [], iamOutboxIds: [] };

    let result: MasterSecurityMembershipMutationResult;
    try {
      result = await this.prisma.$transaction(async (tx) => {
        const replay = await this.admitOrReplayPrivilegedOperation(tx, binding);
        if (replay) return replay;

        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [input.membership.organizationId],
          userIds: [input.targetUserId, input.actorUserId],
        });
        await this.assertPrivilegedActorInTx(tx, input.actorUserId, input.req);

        const freshMembership = await tx.organizationMembership.findUnique({
          where: { id: input.membership.id },
        });
        if (!freshMembership || freshMembership.userId !== input.targetUserId) {
          throw new BadRequestException({
            code: 'MEMBERSHIP_USER_MISMATCH',
            message: 'Membership does not belong to the requested user.',
          });
        }

        const actor = {
          userId: input.actorUserId,
          route: `POST /admin/security/users/${input.targetUserId}/memberships/${input.membership.id}/${input.action === 'MEMBERSHIP_SUSPEND' ? 'suspend' : input.action === 'MEMBERSHIP_REMOVE' ? 'remove' : 'reactivate'}`,
        };
        const reason =
          input.dto.reason ??
          (input.action === 'MEMBERSHIP_SUSPEND'
            ? 'Master Admin membership suspension'
            : input.action === 'MEMBERSHIP_REMOVE'
              ? 'Master Admin membership removal'
              : 'Master Admin membership reactivation');

        let lifecycleApplied:
          | Awaited<ReturnType<IamMembershipLifecycleService['applyLeaverInTransaction']>>
          | Awaited<ReturnType<IamMembershipLifecycleService['applyReactivateInTransaction']>>;

        if (input.action === 'MEMBERSHIP_SUSPEND') {
          if (!canSuspendMembershipStatus(freshMembership.status)) {
            throw new BadRequestException(
              `Cannot suspend membership in status ${freshMembership.status}`,
            );
          }
          const userEmail =
            (
              await tx.user.findUnique({
                where: { id: input.targetUserId },
                select: { email: true },
              })
            )?.email ?? '';
          lifecycleApplied = await this.lifecycle.applyLeaverInTransaction(tx, {
            organizationId: freshMembership.organizationId,
            userId: input.targetUserId,
            userEmail,
            idempotencyKey: `ma-suspend:${securityOperationId}`,
            actor,
            reason,
            targetStatus: MembershipStatus.SUSPENDED,
            auditAction: UserAccessAuditAction.MEMBERSHIP_SUSPENDED,
            description: 'Mitgliedschaft suspendiert',
            skipLockAcquisition: true,
          });
        } else if (input.action === 'MEMBERSHIP_REMOVE') {
          if (!canRemoveMembershipStatus(freshMembership.status)) {
            throw new BadRequestException(
              `Cannot remove membership in status ${freshMembership.status}`,
            );
          }
          if (!input.removeContext?.userEmail) {
            throw new BadRequestException('Remove context required');
          }
          const ownershipConflicts = await detectOwnershipConflicts(
            tx,
            freshMembership.organizationId,
            input.targetUserId,
          );
          if (ownershipConflicts.length > 0) {
            throw new BadRequestException({
              code: 'MEMBERSHIP_OWNERSHIP_CONFLICT',
              message: 'Membership cannot be removed while ownership conflicts exist',
              conflicts: ownershipConflicts,
            });
          }
          lifecycleApplied = await this.lifecycle.applyLeaverInTransaction(tx, {
            organizationId: freshMembership.organizationId,
            userId: input.targetUserId,
            userEmail: input.removeContext.userEmail,
            idempotencyKey: `ma-remove:${securityOperationId}`,
            actor,
            reason,
            targetStatus: MembershipStatus.REMOVED,
            auditAction: UserAccessAuditAction.MEMBERSHIP_REMOVED,
            description: 'Mitgliedschaft entfernt (leaver)',
            ownershipConflicts,
            skipLockAcquisition: true,
          });
        } else {
          await this.assertOrganizationActiveForGrantInTx(tx, freshMembership.organizationId);
          await this.assertTargetUserActiveInTx(tx, input.targetUserId);
          if (!canReactivateMembershipStatus(freshMembership.status)) {
            throw new BadRequestException(
              `Cannot reactivate membership in status ${freshMembership.status}`,
            );
          }
          lifecycleApplied = await this.lifecycle.applyReactivateInTransaction(tx, {
            organizationId: freshMembership.organizationId,
            userId: input.targetUserId,
            membershipId: freshMembership.id,
            idempotencyKey: `ma-reactivate:${securityOperationId}`,
            actor,
            reason,
            role: freshMembership.role,
            preferFreshRoleFields: true,
            skipLockAcquisition: true,
          });
        }

        postCommit.sessionIntentIds = lifecycleApplied.sessionIntentIds;
        postCommit.iamOutboxIds = lifecycleApplied.iamOutboxIds;

        const mutation: MasterSecurityMembershipMutationResult = {
          membershipId: lifecycleApplied.membershipId,
          organizationId: input.membership.organizationId,
          status: lifecycleApplied.status,
          idempotentReplay: false,
          securityOperationId,
        };

        postCommit.maOutboxId = await this.persistAuthoritativeResultInTransaction(
          tx,
          binding,
          mutation,
          input.actorUserId,
          input.req,
          input.action,
        );

        if (input.action === 'MEMBERSHIP_SUSPEND') {
          postCommit.notification = {
            organizationId: freshMembership.organizationId,
            userId: input.targetUserId,
            event: 'suspended',
            result: {
              membershipId: lifecycleApplied.membershipId,
              status: lifecycleApplied.status,
              membershipVersion: lifecycleApplied.membershipVersion,
              outboxIds: lifecycleApplied.iamOutboxIds,
              sessionsRevoked: lifecycleApplied.sessionsRevoked,
              invitesRevoked: lifecycleApplied.invitesRevoked,
              overridesCleared: lifecycleApplied.overridesCleared,
              ownershipConflicts: lifecycleApplied.ownershipConflicts,
              idempotent: false,
            },
            description: 'Mitgliedschaft suspendiert',
            level: 'WARN',
          };
        } else if (input.action === 'MEMBERSHIP_REMOVE') {
          postCommit.notification = {
            organizationId: freshMembership.organizationId,
            userId: input.targetUserId,
            event: 'removed',
            result: {
              membershipId: lifecycleApplied.membershipId,
              status: lifecycleApplied.status,
              membershipVersion: lifecycleApplied.membershipVersion,
              outboxIds: lifecycleApplied.iamOutboxIds,
              sessionsRevoked: lifecycleApplied.sessionsRevoked,
              invitesRevoked: lifecycleApplied.invitesRevoked,
              overridesCleared: lifecycleApplied.overridesCleared,
              ownershipConflicts: lifecycleApplied.ownershipConflicts,
              idempotent: false,
            },
            description: 'Mitgliedschaft entfernt',
            level: 'WARN',
          };
        } else {
          postCommit.notification = {
            organizationId: freshMembership.organizationId,
            userId: input.targetUserId,
            event: 'reactivated',
            result: {
              membershipId: lifecycleApplied.membershipId,
              status: lifecycleApplied.status,
              membershipVersion: lifecycleApplied.membershipVersion,
              outboxIds: lifecycleApplied.iamOutboxIds,
              sessionsRevoked: 0,
              invitesRevoked: 0,
              overridesCleared: 0,
              ownershipConflicts: [],
              idempotent: false,
            },
            description: 'Mitgliedschaft reaktiviert',
            level: 'WARN',
          };
        }

        return mutation;
      });
    } catch (err) {
      const replay = await this.readIdempotentReplay(binding);
      if (replay) return replay;
      throw err;
    }

    if (!result.idempotentReplay) {
      await this.lifecycle.commitLifecycleSideEffects({
        sessionIntentIds: postCommit.sessionIntentIds,
        iamOutboxIds: postCommit.iamOutboxIds,
        notification: postCommit.notification,
      });
      if (postCommit.maOutboxId) {
        try {
          await this.auditDelivery.attemptImmediateDelivery(postCommit.maOutboxId);
        } catch {
          /* durable intent retained */
        }
      }
    }

    return result;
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

  private buildAssignBinding(
    targetUserId: string,
    dto: MasterSecurityMembershipAssignDto,
    actorUserId: string,
    securityOperationId: string,
  ): MasterSecurityMembershipOperationBinding {
    return {
      domain: MASTER_SECURITY_MEMBERSHIP_OPERATION_DOMAIN,
      action: 'MEMBERSHIP_ASSIGN',
      actorUserId,
      targetUserId,
      organizationId: dto.organizationId,
      membershipId: null,
      payloadFingerprint: buildMembershipAssignFingerprint({
        targetUserId,
        organizationId: dto.organizationId,
        membershipRole: dto.membershipRole,
        organizationRoleId: dto.organizationRoleId ?? null,
        reason: dto.reason ?? null,
      }),
      securityOperationId,
    };
  }

  private buildInviteBinding(
    targetUserId: string,
    dto: MasterSecurityMembershipInviteDto,
    actorUserId: string,
    securityOperationId: string,
    membershipRole: MembershipRole,
  ): MasterSecurityMembershipOperationBinding {
    return {
      domain: MASTER_SECURITY_MEMBERSHIP_OPERATION_DOMAIN,
      action: 'MEMBERSHIP_INVITE',
      actorUserId,
      targetUserId,
      organizationId: dto.organizationId,
      membershipId: null,
      payloadFingerprint: buildMembershipInviteFingerprint({
        targetUserId,
        organizationId: dto.organizationId,
        membershipRole,
        organizationRoleId: dto.organizationRoleId ?? null,
        reason: dto.reason ?? null,
      }),
      securityOperationId,
    };
  }

  private buildScopedBinding(
    action: MasterSecurityMembershipOperationAction,
    targetUserId: string,
    membership: { id: string; organizationId: string },
    dto: MasterSecurityMembershipScopedDto,
    actorUserId: string,
    securityOperationId: string,
  ): MasterSecurityMembershipOperationBinding {
    return {
      domain: MASTER_SECURITY_MEMBERSHIP_OPERATION_DOMAIN,
      action,
      actorUserId,
      targetUserId,
      organizationId: membership.organizationId,
      membershipId: membership.id,
      payloadFingerprint: buildMembershipScopedFingerprint({
        targetUserId,
        membershipId: membership.id,
        organizationId: membership.organizationId,
        action,
        reason: dto.reason ?? null,
      }),
      securityOperationId,
    };
  }

  private async admitOrReplayPrivilegedOperation(
    tx: Prisma.TransactionClient,
    binding: MasterSecurityMembershipOperationBinding,
  ): Promise<MasterSecurityMembershipMutationResult | null> {
    await acquireSecurityOperationAdmissionLock(tx, binding.securityOperationId);
    return this.readIdempotentReplayInTx(tx, binding);
  }

  private async assertTargetUserActiveInTx(tx: Prisma.TransactionClient, userId: string) {
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, status: true },
    });
    if (!user) throw new NotFoundException('User not found');
    if (user.status !== UserStatus.ACTIVE) {
      throw new BadRequestException({
        code: 'GLOBAL_ACCOUNT_NOT_ACTIVE',
        message: 'Global account must be ACTIVE for access-granting membership operations.',
      });
    }
    return user;
  }

  /** USR-P3B-OWN-04 — no platform MASTER_ADMIN promotion path exists on these endpoints. */
  private async assertNoPlatformEscalation(_userId: string) {
    return;
  }

  private async assertOrganizationRoleInTx(
    tx: Prisma.TransactionClient,
    organizationId: string,
    organizationRoleId: string,
  ) {
    const role = await tx.organizationRole.findFirst({
      where: { id: organizationRoleId, organizationId, isActive: true },
    });
    if (!role) {
      throw new BadRequestException({
        code: 'ORGANIZATION_ROLE_NOT_FOUND',
        message: 'Organization role not found or not assignable.',
      });
    }
    return role;
  }

  private async assertOrganizationActiveForGrantInTx(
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

  private async readIdempotentReplayInTx(
    tx: Prisma.TransactionClient,
    binding: MasterSecurityMembershipOperationBinding,
  ): Promise<MasterSecurityMembershipMutationResult | null> {
    const auditKey = buildMasterSecurityMembershipAuditIdempotencyKey(binding.securityOperationId);
    const row = await tx.masterAdminAuditOutbox.findUnique({
      where: { idempotencyKey: auditKey },
    });
    if (!row) return null;
    if (!outboxMatchesMembershipOperation(row, binding)) {
      throw new ConflictException({
        code: 'OPERATION_IDEMPOTENCY_CONFLICT',
        message: 'Idempotency key is bound to a different privileged operation.',
      });
    }
    const parsed = readMembershipResultFromOutbox(row);
    if (!parsed || !binding.organizationId) {
      throw new ConflictException({
        code: 'OPERATION_REPLAY_INCOMPLETE',
        message: 'Prior audit exists without a resolvable operation result.',
      });
    }
    const isInviteOnly =
      binding.action === 'MEMBERSHIP_INVITE' && !parsed.membershipId && parsed.inviteId;
    if (!parsed.membershipId && !isInviteOnly) {
      throw new ConflictException({
        code: 'OPERATION_REPLAY_INCOMPLETE',
        message: 'Prior audit exists without a resolvable membership result.',
      });
    }
    let replayStatus = parsed.status as MembershipStatus | null;
    if (!replayStatus && parsed.membershipId) {
      const fresh = await tx.organizationMembership.findUnique({
        where: { id: parsed.membershipId },
        select: { status: true },
      });
      replayStatus = fresh?.status ?? null;
    }
    return {
      membershipId: parsed.membershipId,
      organizationId: binding.organizationId,
      status: replayStatus ?? MembershipStatus.ACTIVE,
      idempotentReplay: true,
      securityOperationId: binding.securityOperationId,
      inviteId: parsed.inviteId,
    };
  }

  private async readIdempotentReplay(
    binding: MasterSecurityMembershipOperationBinding,
  ): Promise<MasterSecurityMembershipMutationResult | null> {
    const auditKey = buildMasterSecurityMembershipAuditIdempotencyKey(binding.securityOperationId);
    const row = await this.prisma.masterAdminAuditOutbox.findUnique({
      where: { idempotencyKey: auditKey },
    });
    if (!row) return null;
    if (!outboxMatchesMembershipOperation(row, binding)) {
      throw new ConflictException({
        code: 'OPERATION_IDEMPOTENCY_CONFLICT',
        message: 'Idempotency key is bound to a different privileged operation.',
      });
    }
    const parsed = readMembershipResultFromOutbox(row);
    if (!parsed?.membershipId && !(binding.action === 'MEMBERSHIP_INVITE' && parsed?.inviteId)) {
      return null;
    }
    return {
      membershipId: parsed?.membershipId ?? null,
      organizationId: binding.organizationId!,
      status: (parsed?.status as MembershipStatus) ?? MembershipStatus.ACTIVE,
      idempotentReplay: true,
      securityOperationId: binding.securityOperationId,
      inviteId: parsed?.inviteId,
    };
  }

  private async persistAuthoritativeResultInTransaction(
    tx: Prisma.TransactionClient,
    binding: MasterSecurityMembershipOperationBinding,
    result: MasterSecurityMembershipMutationResult,
    actorUserId: string,
    req: MasterSecurityMembershipAuditRequest,
    action: MasterSecurityMembershipOperationAction,
  ): Promise<string> {
    const auditKey = buildMasterSecurityMembershipAuditIdempotencyKey(binding.securityOperationId);
    const existing = await tx.masterAdminAuditOutbox.findUnique({
      where: { idempotencyKey: auditKey },
    });
    if (existing) {
      if (!outboxMatchesMembershipOperation(existing, binding)) {
        throw new ConflictException({
          code: 'OPERATION_IDEMPOTENCY_CONFLICT',
          message: 'Idempotency key is bound to a different privileged operation.',
        });
      }
      return existing.id;
    }

    const mfa = resolveMfaAuditFields(req as never);
    const envelope = {
      auditAction: MasterAdminAuditAction.PRIVILEGED_HTTP_MUTATION,
      actorUserId,
      actorPlatformRole: req.user?.platformRole ?? 'MASTER_ADMIN',
      actorPermissions: req.user?.platformPermissions ?? [],
      targetOrganizationId: result.organizationId,
      entityId: result.membershipId ?? result.inviteId ?? undefined,
      description: `Master Admin ${action} (user ${binding.targetUserId})`,
      correlationId: binding.securityOperationId,
      route: `POST /admin/security/users/${binding.targetUserId}/memberships`,
      httpMethod: req.method ?? 'POST',
      httpStatus: 200,
      ipAddress: req.ip ?? req.connection?.remoteAddress,
      userAgent: req.headers?.['user-agent'] as string | undefined,
      mfaStepUpAction: mfa.mfaStepUpAction ?? STEP_UP_ACTION.MASTER_USER_MANAGEMENT,
      mfaAssuranceLevel: mfa.mfaAssuranceLevel,
      metadata: {
        operationBinding: binding,
        membershipId: result.membershipId,
        membershipStatus: result.status,
        inviteId: result.inviteId ?? null,
        idempotent: result.idempotentReplay,
        masterSecurityMembershipAction: action,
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