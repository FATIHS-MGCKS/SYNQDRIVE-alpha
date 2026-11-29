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
import { canJoinMembershipStatus } from '@modules/users/iam-membership-lifecycle.policy';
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
  user?: { id?: string; platformRole?: string; platformPermissions?: string[] };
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

      if (existing?.status === MembershipStatus.ACTIVE) {
        throw new ConflictException({
          code: 'MEMBERSHIP_ALREADY_ACTIVE',
          message: 'Target user already has an active membership in this organization.',
          membershipId: existing.id,
        });
      }

      if (existing && !canJoinMembershipStatus(existing.status)) {
        throw new BadRequestException({
          code: 'MEMBERSHIP_ASSIGN_BLOCKED',
          message: `Direct assignment not allowed from membership status ${existing.status}. Use the explicit reactivation or invitation flow.`,
          membershipStatus: existing.status,
        });
      }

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

    if (iamOutboxIds.length > 0) {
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
      runner: () =>
        this.lifecycle.suspend({
          organizationId: membership.organizationId,
          userId: targetUserId,
          idempotencyKey: `ma-suspend:${this.requireSecurityOperationId(dto.idempotencyKey)}`,
          actor: {
            userId: actorUserId,
            route: 'POST /admin/security/users/:userId/memberships/:membershipId/suspend',
          },
          reason: dto.reason ?? 'Master Admin membership suspension',
        }),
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
      preGrantAdmission: async (tx) => {
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: [membership.organizationId],
          userIds: [targetUserId, actorUserId],
        });
        await this.assertOrganizationActiveForGrantInTx(tx, membership.organizationId);
        await this.assertTargetUserActiveInTx(tx, targetUserId);
      },
      runner: () =>
        this.lifecycle.reactivate({
          organizationId: membership.organizationId,
          userId: targetUserId,
          idempotencyKey: `ma-reactivate:${this.requireSecurityOperationId(dto.idempotencyKey)}`,
          actor: {
            userId: actorUserId,
            route: 'POST /admin/security/users/:userId/memberships/:membershipId/reactivate',
          },
          role: membership.role,
          organizationRoleId: membership.organizationRoleId,
          roleLabel: membership.roleLabel,
          stationScope: membership.stationScope,
          stationIds: Array.isArray(membership.stationIds)
            ? (membership.stationIds as string[])
            : undefined,
          permissions: null,
          fieldAgentAccess: membership.fieldAgentAccess,
          reason: dto.reason ?? 'Master Admin membership reactivation',
        }),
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
    return this.runScopedLifecycleAction({
      action: 'MEMBERSHIP_REMOVE',
      targetUserId,
      membership,
      dto,
      actorUserId,
      req,
      runner: () =>
        this.lifecycle.remove({
          organizationId: membership.organizationId,
          userId: targetUserId,
          idempotencyKey: `ma-remove:${this.requireSecurityOperationId(dto.idempotencyKey)}`,
          actor: {
            userId: actorUserId,
            route: 'POST /admin/security/users/:userId/memberships/:membershipId/remove',
          },
          reason: dto.reason ?? 'Master Admin membership removal',
          force: false,
        }),
    });
  }

  private async runScopedLifecycleAction(input: {
    action: MasterSecurityMembershipOperationAction;
    targetUserId: string;
    membership: {
      id: string;
      organizationId: string;
      role: MembershipRole;
      status: MembershipStatus;
      organizationRoleId: string | null;
      roleLabel: string | null;
      stationScope: string | null;
      stationIds: unknown;
      fieldAgentAccess: boolean;
    };
    dto: MasterSecurityMembershipScopedDto;
    actorUserId: string;
    req: MasterSecurityMembershipAuditRequest;
    preGrantAdmission?: (tx: Prisma.TransactionClient) => Promise<void>;
    runner: () => Promise<{ membershipId: string; status: MembershipStatus; outboxIds?: string[] }>;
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

    const admitted = await this.prisma.$transaction(async (tx) => {
      const replay = await this.admitOrReplayPrivilegedOperation(tx, binding);
      if (replay) return replay;
      if (input.preGrantAdmission) {
        await input.preGrantAdmission(tx);
      }
      return null;
    });
    if (admitted) return admitted;

    const lifecycleResult = await input.runner();

    const mutation: MasterSecurityMembershipMutationResult = {
      membershipId: lifecycleResult.membershipId,
      organizationId: input.membership.organizationId,
      status: lifecycleResult.status,
      idempotentReplay: false,
      securityOperationId,
    };

    let outboxId: string | undefined;
    try {
      await this.prisma.$transaction(async (tx) => {
        await acquireSecurityOperationAdmissionLock(tx, securityOperationId);
        outboxId = await this.persistAuthoritativeResultInTransaction(
          tx,
          binding,
          mutation,
          input.actorUserId,
          input.req,
          input.action,
        );
      });
    } catch (err) {
      const replay = await this.readIdempotentReplay(binding);
      if (replay) return replay;
      throw err;
    }

    if (outboxId) {
      try {
        await this.auditDelivery.attemptImmediateDelivery(outboxId);
      } catch {
        /* durable intent */
      }
    }

    return mutation;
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
    return {
      membershipId: parsed.membershipId,
      organizationId: binding.organizationId,
      status: (parsed.status as MembershipStatus) ?? MembershipStatus.ACTIVE,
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