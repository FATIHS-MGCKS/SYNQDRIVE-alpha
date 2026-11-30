import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MembershipStatus,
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
import { IamSessionPolicyService } from '@modules/auth/iam-session-policy.service';
import type { IamSessionInvalidationTrigger } from '@modules/users/policies/iam-session-invalidation.policy';
import { assertNotLastEffectiveOrgAdmin } from '@modules/users/org-admin-protection.util';
import { assertMasterSecurityCrossActionConflictFree } from './policies/master-security-operation-cross-domain.policy';
import {
  assertPrivilegedMasterAdminActorInTx,
  type MasterSecurityPrivilegedAuditRequest,
} from './policies/master-security-privileged-admission';
import {
  assertGlobalAccountLifecycleTransition,
} from './policies/global-account-lifecycle-transition.policy';
import {
  buildGlobalAccountLifecycleFingerprint,
  buildMasterSecurityGlobalAccountAuditIdempotencyKey,
  MASTER_SECURITY_GLOBAL_ACCOUNT_OPERATION_DOMAIN,
  outboxMatchesGlobalAccountOperation,
  readGlobalAccountResultFromOutbox,
  resolveSecurityOperationId,
  type MasterSecurityGlobalAccountOperationAction,
  type MasterSecurityGlobalAccountOperationBinding,
} from './policies/master-security-global-account-operation.policy';
import type { MasterSecurityGlobalAccountLifecycleDto } from './dto/master-security-global-account-lifecycle.dto';

const GOVERNED_REASON_MIN_LENGTH = 10;

export type MasterSecurityGlobalAccountLifecycleResult = {
  targetUserId: string;
  previousGlobalStatus: UserStatus;
  resultingGlobalStatus: UserStatus;
  lifecycleAction: MasterSecurityGlobalAccountOperationAction;
  securityOperationId: string;
  idempotentReplay: boolean;
};

@Injectable()
export class MasterSecurityGlobalAccountLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessionPolicy: IamSessionPolicyService,
    private readonly auditDelivery: MasterAdminAuditDeliveryService,
  ) {}

  async deactivateGlobalAccount(
    targetUserId: string,
    dto: MasterSecurityGlobalAccountLifecycleDto,
    actorUserId: string,
    req: MasterSecurityPrivilegedAuditRequest,
  ): Promise<MasterSecurityGlobalAccountLifecycleResult> {
    return this.runLifecycleMutation('GLOBAL_DEACTIVATE', targetUserId, dto, actorUserId, req);
  }

  async suspendGlobalAccount(
    targetUserId: string,
    dto: MasterSecurityGlobalAccountLifecycleDto,
    actorUserId: string,
    req: MasterSecurityPrivilegedAuditRequest,
  ): Promise<MasterSecurityGlobalAccountLifecycleResult> {
    return this.runLifecycleMutation('GLOBAL_SUSPEND', targetUserId, dto, actorUserId, req);
  }

  async reactivateGlobalAccount(
    targetUserId: string,
    dto: MasterSecurityGlobalAccountLifecycleDto,
    actorUserId: string,
    req: MasterSecurityPrivilegedAuditRequest,
  ): Promise<MasterSecurityGlobalAccountLifecycleResult> {
    return this.runLifecycleMutation('GLOBAL_REACTIVATE', targetUserId, dto, actorUserId, req, {
      privilegedTargetAllowed: true,
    });
  }

  private async runLifecycleMutation(
    action: MasterSecurityGlobalAccountOperationAction,
    targetUserId: string,
    dto: MasterSecurityGlobalAccountLifecycleDto,
    actorUserId: string,
    req: MasterSecurityPrivilegedAuditRequest,
    options?: { privilegedTargetAllowed?: boolean },
  ): Promise<MasterSecurityGlobalAccountLifecycleResult> {
    const securityOperationId = this.requireSecurityOperationId(dto.idempotencyKey);
  const reason = this.resolveReason(action, dto.reason);
    const binding = this.buildBinding(action, targetUserId, actorUserId, securityOperationId, reason);

    const postCommit: { sessionIntentIds: string[]; maOutboxId?: string } = {
      sessionIntentIds: [],
    };

    let result: MasterSecurityGlobalAccountLifecycleResult;
    try {
      result = await this.prisma.$transaction(async (tx) => {
        const replay = await this.admitOrReplayPrivilegedOperation(tx, binding);
        if (replay) return replay;

        const activeMembershipOrgIds = await this.resolveActiveMembershipOrgIdsInTx(
          tx,
          targetUserId,
        );
        await acquireCanonicalSecurityMutationLocks(tx, {
          organizationIds: activeMembershipOrgIds,
          userIds: [targetUserId, actorUserId],
        });
        await assertPrivilegedMasterAdminActorInTx(tx, actorUserId, req);

        const target = await tx.user.findUnique({
          where: { id: targetUserId },
          select: {
            id: true,
            status: true,
            platformRole: true,
            securityVersion: true,
            sessionVersion: true,
          },
        });
        if (!target) throw new NotFoundException('User not found');

        this.assertSelfTargetDenied(actorUserId, targetUserId, action);
        if (!options?.privilegedTargetAllowed) {
          this.assertPrivilegedTargetPolicy(target.platformRole, action);
        }
        await this.assertPlatformAdminSurvivalInTx(tx, target);
        await this.assertOrgAdminSurvivalForTargetInTx(tx, targetUserId);

        const nextStatus = assertGlobalAccountLifecycleTransition(target.status, action);
        if (nextStatus === target.status) {
          throw new BadRequestException({
            code: 'GLOBAL_ACCOUNT_ALREADY_IN_TARGET_STATE',
            message: 'Global account is already in the requested state.',
          });
        }

        const blockAccount = this.shouldInvalidateSessions(action);
        const updated = await tx.user.update({
          where: { id: targetUserId },
          data: {
            status: nextStatus,
            securityVersion: { increment: 1 },
            ...(blockAccount ? { sessionVersion: { increment: 1 } } : {}),
          },
          select: {
            status: true,
            securityVersion: true,
            sessionVersion: true,
          },
        });

        if (this.shouldInvalidateSessions(action)) {
          const trigger = this.sessionTriggerForAction(action);
          const enqueued = await this.sessionPolicy.enqueueInTransaction(tx, {
            eventType: trigger,
            userId: targetUserId,
            actorUserId,
            idempotencyKey: `ma-global-account:${action}:${securityOperationId}`,
            mutationVersion: updated.sessionVersion,
            metadata: {
              reason,
              priorStatus: target.status,
              nextStatus,
            },
          });
          postCommit.sessionIntentIds = enqueued.intentIds;
        }

        const mutation: MasterSecurityGlobalAccountLifecycleResult = {
          targetUserId,
          previousGlobalStatus: target.status,
          resultingGlobalStatus: updated.status,
          lifecycleAction: action,
          idempotentReplay: false,
          securityOperationId,
        };

        postCommit.maOutboxId = await this.persistAuthoritativeResultInTransaction(
          tx,
          binding,
          mutation,
          actorUserId,
          req,
          reason,
        );

        return mutation;
      });
    } catch (err) {
      const replay = await this.readIdempotentReplay(binding);
      if (replay) return replay;
      throw err;
    }

    if (!result.idempotentReplay) {
      if (postCommit.sessionIntentIds.length > 0) {
        await this.sessionPolicy.processIntents(postCommit.sessionIntentIds);
      }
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

  /**
   * MASTER_ADMIN targets are denied on deactivate/suspend by default (PRIVILEGED_TARGET_POLICY_DENY).
   * Reactivation may still be allowed so an owner can restore a suspended platform admin after review.
   */
  private assertPrivilegedTargetPolicy(
    platformRole: UserPlatformRole,
    action: MasterSecurityGlobalAccountOperationAction,
  ) {
    if (platformRole !== UserPlatformRole.MASTER_ADMIN) return;
    if (action === 'GLOBAL_REACTIVATE') return;
    throw new BadRequestException({
      code: 'PRIVILEGED_TARGET_POLICY_DENY',
      message: 'Privileged MASTER_ADMIN targets cannot be deactivated or suspended via this endpoint.',
      action,
    });
  }

  private assertSelfTargetDenied(
    actorUserId: string,
    targetUserId: string,
    action: MasterSecurityGlobalAccountOperationAction,
  ) {
    if (actorUserId !== targetUserId) return;
    if (action === 'GLOBAL_REACTIVATE') return;
    throw new BadRequestException({
      code: 'SELF_TARGET_POLICY_DENY',
      message: 'Actors cannot suspend or deactivate their own global account.',
      action,
    });
  }

  private async assertPlatformAdminSurvivalInTx(
    tx: Prisma.TransactionClient,
    target: { id: string; platformRole: UserPlatformRole; status: UserStatus },
  ) {
    if (target.platformRole !== UserPlatformRole.MASTER_ADMIN) return;
    if (target.status !== UserStatus.ACTIVE) return;
    const others = await tx.user.count({
      where: {
        platformRole: UserPlatformRole.MASTER_ADMIN,
        status: UserStatus.ACTIVE,
        id: { not: target.id },
      },
    });
    if (others === 0) {
      throw new BadRequestException({
        code: 'LAST_PLATFORM_MASTER_ADMIN',
        message: 'Cannot block the last active MASTER_ADMIN platform account.',
      });
    }
  }

  private async resolveActiveMembershipOrgIdsInTx(
    tx: Prisma.TransactionClient,
    targetUserId: string,
  ): Promise<string[]> {
    const memberships = await tx.organizationMembership.findMany({
      where: {
        userId: targetUserId,
        status: MembershipStatus.ACTIVE,
      },
      select: { organizationId: true },
      distinct: ['organizationId'],
    });
    return memberships.map((m) => m.organizationId).sort();
  }

  private async assertOrgAdminSurvivalForTargetInTx(
    tx: Prisma.TransactionClient,
    targetUserId: string,
  ) {
    const orgIds = await this.resolveActiveMembershipOrgIdsInTx(tx, targetUserId);
    for (const organizationId of orgIds) {
      await assertNotLastEffectiveOrgAdmin(tx, organizationId, targetUserId);
    }
  }

  private shouldInvalidateSessions(action: MasterSecurityGlobalAccountOperationAction): boolean {
    return action === 'GLOBAL_DEACTIVATE' || action === 'GLOBAL_SUSPEND';
  }

  private sessionTriggerForAction(
    action: MasterSecurityGlobalAccountOperationAction,
  ): IamSessionInvalidationTrigger {
    return action === 'GLOBAL_DEACTIVATE'
      ? 'GLOBAL_ACCOUNT_DEACTIVATED'
      : 'GLOBAL_ACCOUNT_SUSPENDED';
  }

  private resolveReason(
    action: MasterSecurityGlobalAccountOperationAction,
    reason: string | undefined,
  ): string {
    const trimmed = reason?.trim() ?? '';
    if (action === 'GLOBAL_DEACTIVATE' || action === 'GLOBAL_SUSPEND') {
      if (trimmed.length < GOVERNED_REASON_MIN_LENGTH) {
        throw new BadRequestException({
          code: 'GOVERNED_REASON_REQUIRED',
          message: `reason is required with at least ${GOVERNED_REASON_MIN_LENGTH} characters for ${action}.`,
        });
      }
      return trimmed;
    }
    if (trimmed.length > 0 && trimmed.length < GOVERNED_REASON_MIN_LENGTH) {
      throw new BadRequestException({
        code: 'GOVERNED_REASON_INVALID',
        message: `When provided, reason must be at least ${GOVERNED_REASON_MIN_LENGTH} characters.`,
      });
    }
    return trimmed || 'Master Admin global account reactivation';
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

  private buildBinding(
    action: MasterSecurityGlobalAccountOperationAction,
    targetUserId: string,
    actorUserId: string,
    securityOperationId: string,
    reason: string,
  ): MasterSecurityGlobalAccountOperationBinding {
    return {
      domain: MASTER_SECURITY_GLOBAL_ACCOUNT_OPERATION_DOMAIN,
      action,
      actorUserId,
      targetUserId,
      payloadFingerprint: buildGlobalAccountLifecycleFingerprint({
        targetUserId,
        action,
        reason,
      }),
      securityOperationId,
    };
  }

  private async admitOrReplayPrivilegedOperation(
    tx: Prisma.TransactionClient,
    binding: MasterSecurityGlobalAccountOperationBinding,
  ): Promise<MasterSecurityGlobalAccountLifecycleResult | null> {
    await acquireSecurityOperationAdmissionLock(tx, binding.securityOperationId);
    await assertMasterSecurityCrossActionConflictFree(
      tx,
      binding.securityOperationId,
      MASTER_SECURITY_GLOBAL_ACCOUNT_OPERATION_DOMAIN,
    );
    return this.readIdempotentReplayInTx(tx, binding);
  }

  private async readIdempotentReplayInTx(
    tx: Prisma.TransactionClient,
    binding: MasterSecurityGlobalAccountOperationBinding,
  ): Promise<MasterSecurityGlobalAccountLifecycleResult | null> {
    const auditKey = buildMasterSecurityGlobalAccountAuditIdempotencyKey(
      binding.securityOperationId,
    );
    const row = await tx.masterAdminAuditOutbox.findUnique({
      where: { idempotencyKey: auditKey },
    });
    if (!row) return null;
    if (!outboxMatchesGlobalAccountOperation(row, binding)) {
      throw new ConflictException({
        code: 'OPERATION_IDEMPOTENCY_CONFLICT',
        message: 'Idempotency key is bound to a different privileged operation.',
      });
    }
    let parsed = readGlobalAccountResultFromOutbox(row);
    if (!parsed?.globalAccountStatus) {
      const live = await tx.user.findUnique({
        where: { id: binding.targetUserId },
        select: { status: true },
      });
      if (!live) return null;
      parsed = {
        globalAccountStatus: live.status,
        previousGlobalStatus: live.status,
        idempotent: true,
      };
    }
    return {
      targetUserId: binding.targetUserId,
      previousGlobalStatus:
        (parsed.previousGlobalStatus as UserStatus | undefined) ?? parsed.globalAccountStatus,
      resultingGlobalStatus: parsed.globalAccountStatus,
      lifecycleAction: binding.action,
      idempotentReplay: true,
      securityOperationId: binding.securityOperationId,
    };
  }

  private async readIdempotentReplay(
    binding: MasterSecurityGlobalAccountOperationBinding,
  ): Promise<MasterSecurityGlobalAccountLifecycleResult | null> {
    const auditKey = buildMasterSecurityGlobalAccountAuditIdempotencyKey(
      binding.securityOperationId,
    );
    const row = await this.prisma.masterAdminAuditOutbox.findUnique({
      where: { idempotencyKey: auditKey },
    });
    if (!row) return null;
    if (!outboxMatchesGlobalAccountOperation(row, binding)) {
      throw new ConflictException({
        code: 'OPERATION_IDEMPOTENCY_CONFLICT',
        message: 'Idempotency key is bound to a different privileged operation.',
      });
    }
    const parsed = readGlobalAccountResultFromOutbox(row);
    if (!parsed?.globalAccountStatus) return null;
    return {
      targetUserId: binding.targetUserId,
      previousGlobalStatus:
        (parsed.previousGlobalStatus as UserStatus | undefined) ?? parsed.globalAccountStatus,
      resultingGlobalStatus: parsed.globalAccountStatus,
      lifecycleAction: binding.action,
      idempotentReplay: true,
      securityOperationId: binding.securityOperationId,
    };
  }

  private async persistAuthoritativeResultInTransaction(
    tx: Prisma.TransactionClient,
    binding: MasterSecurityGlobalAccountOperationBinding,
    result: MasterSecurityGlobalAccountLifecycleResult,
    actorUserId: string,
    req: MasterSecurityPrivilegedAuditRequest,
    reason: string,
  ): Promise<string> {
    const auditKey = buildMasterSecurityGlobalAccountAuditIdempotencyKey(
      binding.securityOperationId,
    );
    const existing = await tx.masterAdminAuditOutbox.findUnique({
      where: { idempotencyKey: auditKey },
    });
    if (existing) {
      if (!outboxMatchesGlobalAccountOperation(existing, binding)) {
        throw new ConflictException({
          code: 'OPERATION_IDEMPOTENCY_CONFLICT',
          message: 'Idempotency key is bound to a different privileged operation.',
        });
      }
      return existing.id;
    }

    const mfa = resolveMfaAuditFields(req as never);
    const routeAction =
      binding.action === 'GLOBAL_DEACTIVATE'
        ? 'deactivate'
        : binding.action === 'GLOBAL_SUSPEND'
          ? 'suspend'
          : 'reactivate';
    const envelope = {
      auditAction: MasterAdminAuditAction.PRIVILEGED_HTTP_MUTATION,
      actorUserId,
      actorPlatformRole: req.user?.platformRole ?? 'MASTER_ADMIN',
      actorPermissions: req.user?.platformPermissions ?? [],
      entityId: binding.targetUserId,
      description: `Master Admin ${binding.action} (user ${binding.targetUserId})`,
      correlationId: binding.securityOperationId,
      route: `POST /admin/security/users/${binding.targetUserId}/${routeAction}`,
      httpMethod: req.method ?? 'POST',
      httpStatus: 200,
      ipAddress: req.ip ?? req.connection?.remoteAddress,
      userAgent: req.headers?.['user-agent'] as string | undefined,
      mfaStepUpAction: mfa.mfaStepUpAction ?? STEP_UP_ACTION.MASTER_USER_MANAGEMENT,
      mfaAssuranceLevel: mfa.mfaAssuranceLevel,
      metadata: {
        operationBinding: binding,
        previousGlobalStatus: result.previousGlobalStatus,
        resultingGlobalStatus: result.resultingGlobalStatus,
        idempotent: result.idempotentReplay,
        masterSecurityGlobalAccountAction: binding.action,
        reason,
      },
    };

    return this.auditDelivery.persistAuthoritativeAuditIntent(
      envelope,
      {
        idempotencyKey: auditKey,
        occurredAt: new Date(),
        auditScope: MasterAdminAuditScope.PLATFORM,
        organizationContextId: null,
      },
      tx,
    );
  }
}