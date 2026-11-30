import { BadRequestException } from '@nestjs/common';
import { Prisma, UserPlatformRole, UserStatus } from '@prisma/client';
import type { AuthSessionClaims } from '@shared/auth/auth-session-claims.types';

export type MasterSecurityPrivilegedAuditRequest = {
  user?: {
    id?: string;
    platformRole?: string;
    platformPermissions?: string[];
    securityVersion?: number;
    sessionVersion?: number;
    tokenFamily?: string;
    sessionClaims?: AuthSessionClaims;
  };
  method?: string;
  ip?: string;
  connection?: { remoteAddress?: string };
  headers?: Record<string, string | string[] | undefined>;
  /** Trusted in-process callers (unit harness only) — never set on HTTP requests. */
  trustedInternalExecution?: boolean;
};

function resolveAdmittedSecurityVersion(
  admitted: NonNullable<MasterSecurityPrivilegedAuditRequest['user']>,
): number | undefined {
  if (admitted.securityVersion != null) return admitted.securityVersion;
  return admitted.sessionClaims?.securityVersion;
}

function isPrivilegedHttpMutation(req?: MasterSecurityPrivilegedAuditRequest): boolean {
  if (req?.trustedInternalExecution) return false;
  const method = req?.method?.toUpperCase();
  return method === 'POST' || method === 'PATCH' || method === 'PUT' || method === 'DELETE';
}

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

  if (req?.trustedInternalExecution) {
    return;
  }

  const admitted = req?.user;
  const httpMutation = isPrivilegedHttpMutation(req);

  if (httpMutation) {
    if (!admitted?.id) {
      throw new BadRequestException({
        code: 'PRIVILEGED_ACTOR_CONTEXT_REQUIRED',
        message: 'Privileged HTTP mutation requires authenticated actor binding.',
      });
    }
    if (admitted.id !== actorUserId) {
      throw new BadRequestException({
        code: 'PRIVILEGED_ACTOR_IDENTITY_MISMATCH',
        message: 'Authenticated actor does not match admitted identity.',
      });
    }
  }

  if (admitted?.id && admitted.id === actorUserId) {
    const tokenFamily =
      typeof admitted.tokenFamily === 'string' ? admitted.tokenFamily.trim() : '';
    if (!tokenFamily) {
      throw new BadRequestException({
        code: 'PRIVILEGED_ACTOR_SESSION_BINDING_REQUIRED',
        message: 'Privileged mutation requires admitted token family binding.',
      });
    }
    const admittedSecurity = resolveAdmittedSecurityVersion(admitted);
    if (admittedSecurity == null) {
      throw new BadRequestException({
        code: 'PRIVILEGED_ACTOR_SECURITY_CONTEXT_REQUIRED',
        message: 'Privileged HTTP mutation requires canonical securityVersion in session claims.',
      });
    }
    if (admitted.sessionVersion == null) {
      throw new BadRequestException({
        code: 'PRIVILEGED_ACTOR_SESSION_CONTEXT_REQUIRED',
        message: 'Privileged HTTP mutation requires sessionVersion in session claims.',
      });
    }
    if (admittedSecurity !== actor.securityVersion) {
      throw new BadRequestException({
        code: 'PRIVILEGED_ACTOR_SECURITY_STALE',
        message: 'Privileged security generation no longer matches authoritative actor state.',
      });
    }
    if (admitted.sessionVersion !== actor.sessionVersion) {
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
  } else if (httpMutation) {
    throw new BadRequestException({
      code: 'PRIVILEGED_ACTOR_SESSION_BINDING_REQUIRED',
      message: 'Privileged HTTP mutation requires admitted token family binding.',
    });
  }
}