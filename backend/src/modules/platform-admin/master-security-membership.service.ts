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
import { IamMembershipLifecycleService } from '@modules/users/iam-membership-lifecycle.service';
import { OrganizationInviteService } from '@modules/users/organization-invite.service';
import { OrganizationRoleService } from '@modules/users/organization-role.service';
import { canJoinMembershipStatus, canReactivateMembershipStatus } from '@modules/users/iam-membership-lifecycle.policy';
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
  membershipId: string;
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
  ) {}

  async assignMembership(
    targetUserId: string,
    dto: MasterSecurityMembershipAssignDto,
    actorUserId: string,
    req: MasterSecurityMembershipAuditRequest,
  ): Promise<MasterSecurityMembershipMutationResult> {
    await this.assertTargetUser(targetUserId);
    await this.assertNoPlatformEscalation(targetUserId);
    const securityOperationId = resolveSecurityOperationId(dto.idempotencyKey);
    const binding: MasterSecurityMembershipOperationBinding = {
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
      }),
      securityOperationId,
    };

    const prior = await this.readIdempotentReplay(binding);
    if (prior) return prior;

    await this.roleService.ensureDefaultRoles(dto.organizationId, actorUserId);
    if (dto.organizationRoleId) {
      await this.assertOrganizationRole(dto.organizationId, dto.organizationRoleId);
    }

    await this.prisma.$transaction(async (tx) => {
      await acquireSecurityOperationAdmissionLock(tx, securityOperationId);
      await this.assertOrganizationActiveForGrantInTx(tx, dto.organizationId);
    });

    const existing = await this.prisma.organizationMembership.findUnique({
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

    let membershipId: string;
    let status: MembershipStatus;

    if (!existing) {
      const joined = await this.lifecycle.join({
        organizationId: dto.organizationId,
        userId: targetUserId,
        idempotencyKey: `ma-assign:${securityOperationId}`,
        role: dto.membershipRole,
        actor: { userId: actorUserId, route: 'POST /admin/security/users/:userId/memberships/assign' },
        reason: dto.reason ?? 'Master Admin direct assignment',
        source: 'provisioning',
      });
      membershipId = joined.membershipId;
      status = joined.status;
    } else if (canReactivateMembershipStatus(existing.status)) {
      const reactivated = await this.lifecycle.reactivate({
        organizationId: dto.organizationId,
        userId: targetUserId,
        idempotencyKey: `ma-assign-reactivate:${securityOperationId}`,
        actor: { userId: actorUserId, route: 'POST /admin/security/users/:userId/memberships/assign' },
        role: dto.membershipRole,
        organizationRoleId: dto.organizationRoleId ?? existing.organizationRoleId,
        roleLabel: existing.roleLabel,
        stationScope: existing.stationScope,
        stationIds: Array.isArray(existing.stationIds)
          ? (existing.stationIds as string[])
          : undefined,
        permissions: null,
        fieldAgentAccess: existing.fieldAgentAccess,
        reason: dto.reason ?? 'Master Admin direct assignment (reactivation)',
      });
      membershipId = reactivated.membershipId;
      status = reactivated.status;
    } else if (canJoinMembershipStatus(existing.status)) {
      const joined = await this.lifecycle.join({
        organizationId: dto.organizationId,
        userId: targetUserId,
        idempotencyKey: `ma-assign-join:${securityOperationId}`,
        role: dto.membershipRole,
        actor: { userId: actorUserId, route: 'POST /admin/security/users/:userId/memberships/assign' },
        reason: dto.reason ?? 'Master Admin direct assignment',
        source: 'provisioning',
      });
      membershipId = joined.membershipId;
      status = joined.status;
    } else {
      throw new BadRequestException({
        code: 'MEMBERSHIP_ASSIGN_BLOCKED',
        message: `Assignment not allowed from membership status ${existing.status}.`,
      });
    }

    if (dto.organizationRoleId && status === MembershipStatus.ACTIVE) {
      await this.roleService.assignRoleToUser(
        dto.organizationId,
        targetUserId,
        dto.organizationRoleId,
        actorUserId,
      );
    }

    const result: MasterSecurityMembershipMutationResult = {
      membershipId,
      organizationId: dto.organizationId,
      status,
      idempotentReplay: false,
      securityOperationId,
    };
    await this.persistOperationAudit(binding, result, actorUserId, req, 'MEMBERSHIP_ASSIGN');
    return result;
  }

  async inviteMembership(
    targetUserId: string,
    dto: MasterSecurityMembershipInviteDto,
    actorUserId: string,
    req: MasterSecurityMembershipAuditRequest,
  ): Promise<MasterSecurityMembershipMutationResult> {
    const user = await this.assertTargetUser(targetUserId);
    await this.assertNoPlatformEscalation(targetUserId);
    const securityOperationId = resolveSecurityOperationId(dto.idempotencyKey);
    const membershipRole = dto.membershipRole ?? MembershipRole.WORKER;
    const binding: MasterSecurityMembershipOperationBinding = {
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
      }),
      securityOperationId,
    };

    const prior = await this.readIdempotentReplay(binding);
    if (prior) return prior;

    await this.prisma.$transaction(async (tx) => {
      await acquireSecurityOperationAdmissionLock(tx, securityOperationId);
      await this.assertOrganizationActiveForGrantInTx(tx, dto.organizationId);
    });

    const invite = await this.inviteService.createInvite(
      dto.organizationId,
      {
        email: user.email,
        membershipRole,
        organizationRoleId: dto.organizationRoleId,
      },
      actorUserId,
      { platformRole: 'MASTER_ADMIN', id: actorUserId },
    );

    const membership = await this.prisma.organizationMembership.findFirst({
      where: {
        userId: targetUserId,
        organizationId: dto.organizationId,
        status: { not: MembershipStatus.REMOVED },
      },
      orderBy: { updatedAt: 'desc' },
    });

    const result: MasterSecurityMembershipMutationResult = {
      membershipId: membership?.id ?? invite.inviteId,
      organizationId: dto.organizationId,
      status: membership?.status ?? MembershipStatus.INVITED,
      idempotentReplay: false,
      securityOperationId,
      inviteId: invite.inviteId,
    };
    await this.persistOperationAudit(binding, result, actorUserId, req, 'MEMBERSHIP_INVITE');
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
          idempotencyKey: `ma-suspend:${resolveSecurityOperationId(dto.idempotencyKey)}`,
          actor: { userId: actorUserId, route: 'POST /admin/security/users/:userId/memberships/:membershipId/suspend' },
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
    const user = await this.assertTargetUser(targetUserId);
    if (user.status !== UserStatus.ACTIVE) {
      throw new BadRequestException({
        code: 'GLOBAL_ACCOUNT_NOT_ACTIVE',
        message: 'Global account must be ACTIVE before membership reactivation.',
      });
    }
    const membership = await this.resolveMembershipForUser(targetUserId, membershipId);
    await this.prisma.$transaction(async (tx) => {
      await this.assertOrganizationActiveForGrantInTx(tx, membership.organizationId);
    });
    return this.runScopedLifecycleAction({
      action: 'MEMBERSHIP_REACTIVATE',
      targetUserId,
      membership,
      dto,
      actorUserId,
      req,
      runner: () =>
        this.lifecycle.reactivate({
          organizationId: membership.organizationId,
          userId: targetUserId,
          idempotencyKey: `ma-reactivate:${resolveSecurityOperationId(dto.idempotencyKey)}`,
          actor: { userId: actorUserId, route: 'POST /admin/security/users/:userId/memberships/:membershipId/reactivate' },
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
          idempotencyKey: `ma-remove:${resolveSecurityOperationId(dto.idempotencyKey)}`,
          actor: { userId: actorUserId, route: 'POST /admin/security/users/:userId/memberships/:membershipId/remove' },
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
    runner: () => Promise<{ membershipId: string; status: MembershipStatus }>;
  }): Promise<MasterSecurityMembershipMutationResult> {
    await this.assertUserExists(input.targetUserId);
    const securityOperationId = resolveSecurityOperationId(input.dto.idempotencyKey);
    const binding: MasterSecurityMembershipOperationBinding = {
      domain: MASTER_SECURITY_MEMBERSHIP_OPERATION_DOMAIN,
      action: input.action,
      actorUserId: input.actorUserId,
      targetUserId: input.targetUserId,
      organizationId: input.membership.organizationId,
      membershipId: input.membership.id,
      payloadFingerprint: buildMembershipScopedFingerprint({
        targetUserId: input.targetUserId,
        membershipId: input.membership.id,
        organizationId: input.membership.organizationId,
        action: input.action,
      }),
      securityOperationId,
    };

    const prior = await this.readIdempotentReplay(binding);
    if (prior) return prior;

    const lifecycleResult = await input.runner();
    const result: MasterSecurityMembershipMutationResult = {
      membershipId: lifecycleResult.membershipId,
      organizationId: input.membership.organizationId,
      status: lifecycleResult.status,
      idempotentReplay: false,
      securityOperationId,
    };
    await this.persistOperationAudit(binding, result, input.actorUserId, input.req, input.action);
    return result;
  }

  private async assertUserExists(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, status: true, platformRole: true },
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  private async assertTargetUser(userId: string) {
    const user = await this.assertUserExists(userId);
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

  private async assertOrganizationRole(organizationId: string, organizationRoleId: string) {
    const role = await this.prisma.organizationRole.findFirst({
      where: { id: organizationRoleId, organizationId, isActive: true },
      select: { id: true },
    });
    if (!role) {
      throw new BadRequestException({
        code: 'ORGANIZATION_ROLE_NOT_FOUND',
        message: 'Organization role not found or not assignable.',
      });
    }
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
    if (!parsed?.membershipId || !binding.organizationId) {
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

  private async persistOperationAudit(
    binding: MasterSecurityMembershipOperationBinding,
    result: MasterSecurityMembershipMutationResult,
    actorUserId: string,
    req: MasterSecurityMembershipAuditRequest,
    action: MasterSecurityMembershipOperationAction,
  ) {
    const auditKey = buildMasterSecurityMembershipAuditIdempotencyKey(binding.securityOperationId);
    const mfa = resolveMfaAuditFields(req as never);
    const envelope = {
      auditAction: MasterAdminAuditAction.PRIVILEGED_HTTP_MUTATION,
      actorUserId,
      actorPlatformRole: req.user?.platformRole ?? 'MASTER_ADMIN',
      actorPermissions: req.user?.platformPermissions ?? [],
      targetOrganizationId: result.organizationId,
      entityId: result.membershipId,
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

    let outboxId: string | undefined;
    await this.prisma.$transaction(async (tx) => {
      await acquireSecurityOperationAdmissionLock(tx, binding.securityOperationId);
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
        outboxId = existing.id;
        return;
      }
      outboxId = await this.auditDelivery.persistAuthoritativeAuditIntent(
        envelope,
        {
          idempotencyKey: auditKey,
          occurredAt: new Date(),
          auditScope: MasterAdminAuditScope.ORGANIZATION_CONTEXT,
          organizationContextId: result.organizationId,
        },
        tx,
      );
    });
    if (outboxId) {
      try {
        await this.auditDelivery.attemptImmediateDelivery(outboxId);
      } catch {
        /* durable intent committed */
      }
    }
  }
}