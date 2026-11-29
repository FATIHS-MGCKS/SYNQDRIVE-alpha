import { BadRequestException } from '@nestjs/common';
import { Prisma, UserPlatformRole, UserStatus } from '@prisma/client';

export type MasterSecurityPrivilegedAuditRequest = {
  user?: {
    id?: string;
    platformRole?: string;
    platformPermissions?: string[];
    securityVersion?: number;
    sessionVersion?: number;
    tokenFamily?: string;
  };
  method?: string;
  ip?: string;
  connection?: { remoteAddress?: string };
  headers?: Record<string, string | string[] | undefined>;
};

export async function assertPrivilegedMasterAdminActorInTx(
  tx: Prisma.TransactionClient,
  actorUserId: string,
  req?: MasterSecurityPrivilegedAuditRequest,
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
      message: 'Privileged operations require MASTER_ADMIN.',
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