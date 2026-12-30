import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProspectStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import {
  mapPersistedProspectLeadScore,
  ProspectLeadScoreService,
} from '../lead-score/prospect-lead-score.service';
import { ProspectDetailDto } from '../dto/prospect-response.dto';
import { ProspectLifecycleTransitionRecordDto } from '../dto/prospect-lifecycle-transition-response.dto';
import {
  isProspectLifecycleTransitionAllowed,
} from './prospect-lifecycle.transition';
const ACTIVE_PROSPECT_WHERE = { archivedAt: null } satisfies Prisma.ProspectWhereInput;

const PROSPECT_DETAIL_INCLUDE = {
  companyIdentity: true,
  locations: { orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }] },
  contacts: { orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }] },
  digitalPresence: true,
  fleetProfile: true,
  currentAdmittedSnapshot: true,
} satisfies Prisma.ProspectInclude;

const DEFAULT_HISTORY_LIMIT = 50;
const MAX_HISTORY_LIMIT = 100;

export type ProspectLifecycleTransitionRequest = {
  toStatus: ProspectStatus;
  reasonCode?: string;
  nonLinearOverride?: boolean;
  actorUserId?: string;
  actorPlatformPermissions?: string[];
};

@Injectable()
export class ProspectLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly prospectLeadScores: ProspectLeadScoreService,
  ) {}

  async transitionAdmin(
    prospectId: string,
    body: ProspectLifecycleTransitionRequest,
  ): Promise<ProspectDetailDto> {
    const prospect = await this.prisma.prospect.findFirst({
      where: { id: prospectId, ...ACTIVE_PROSPECT_WHERE },
    });
    if (!prospect) throw new NotFoundException('Prospect not found');

    const fromStatus = prospect.status;
    const nonLinearOverride = body.nonLinearOverride === true;
    if (nonLinearOverride) {
      const claims = body.actorPlatformPermissions ?? [];
      if (!claims.includes(PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_WRITE)) {
        throw new ForbiddenException({
          code: 'LIFECYCLE_OVERRIDE_FORBIDDEN',
          message: 'Non-linear lifecycle override requires master.prospects.write',
        });
      }
    }

    const onHoldResumeStatus = await this.resolveOnHoldResumeStatus(prospectId, fromStatus);

    const allowed = isProspectLifecycleTransitionAllowed(fromStatus, body.toStatus, {
      hasConvertedOrg: Boolean(prospect.convertedOrgId),
      onHoldResumeStatus,
      nonLinearOverride,
    });

    if (!allowed) {
      throw new ConflictException({
        code: 'INVALID_LIFECYCLE_TRANSITION',
        message: `Cannot transition from ${fromStatus} to ${body.toStatus}`,
        fromStatus,
        toStatus: body.toStatus,
      });
    }

    const row = await this.prisma.$transaction(async (tx) => {
      await tx.prospectLifecycleTransition.create({
        data: {
          prospectId,
          fromStatus,
          toStatus: body.toStatus,
          reasonCode: body.reasonCode ?? null,
          nonLinearOverride,
          actorUserId: body.actorUserId ?? null,
        },
      });

      return tx.prospect.update({
        where: { id: prospectId },
        data: {
          status: body.toStatus,
          lockVersion: { increment: 1 },
          ...(body.actorUserId
            ? { updatedByUser: { connect: { id: body.actorUserId } } }
            : {}),
        },
        include: PROSPECT_DETAIL_INCLUDE,
      });
    });

    const latest = await this.prospectLeadScores.findLatestForProspect(prospectId);
    const latestLeadScore = latest ? mapPersistedProspectLeadScore(latest) : null;
    return ProspectDetailDto.fromAggregate({ ...row, latestLeadScore });
  }

  async recordBootstrapTransition(
    tx: Prisma.TransactionClient,
    prospectId: string,
    toStatus: ProspectStatus,
    actorUserId?: string,
  ): Promise<void> {
    if (toStatus === ProspectStatus.NEW) return;
    await tx.prospectLifecycleTransition.create({
      data: {
        prospectId,
        fromStatus: ProspectStatus.NEW,
        toStatus,
        reasonCode: 'bootstrap_create',
        actorUserId: actorUserId ?? null,
      },
    });
  }

  async listTransitionsAdmin(
    prospectId: string,
    options: { cursor?: string; limit?: number },
  ): Promise<{ items: ProspectLifecycleTransitionRecordDto[]; nextCursor: string | null }> {
    await this.requireActiveProspect(prospectId);
    const limit = Math.min(Math.max(options.limit ?? DEFAULT_HISTORY_LIMIT, 1), MAX_HISTORY_LIMIT);

    const rows = await this.prisma.prospectLifecycleTransition.findMany({
      where: { prospectId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(options.cursor
        ? {
            cursor: { id: options.cursor },
            skip: 1,
          }
        : {}),
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? page[page.length - 1]?.id ?? null : null;

    return {
      items: page.map((row) => ProspectLifecycleTransitionRecordDto.fromEntity(row)),
      nextCursor,
    };
  }

  private async resolveOnHoldResumeStatus(
    prospectId: string,
    currentStatus: ProspectStatus,
  ): Promise<ProspectStatus | null> {
    if (currentStatus !== ProspectStatus.ON_HOLD) return null;

    const lastHold = await this.prisma.prospectLifecycleTransition.findFirst({
      where: { prospectId, toStatus: ProspectStatus.ON_HOLD },
      orderBy: { createdAt: 'desc' },
    });
    return lastHold?.fromStatus ?? null;
  }

  private async requireActiveProspect(prospectId: string): Promise<void> {
    const exists = await this.prisma.prospect.findFirst({
      where: { id: prospectId, ...ACTIVE_PROSPECT_WHERE },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Prospect not found');
  }
}