import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { calculateLeadScoreV1 } from './lead-score-v1.calculator';
import { LEAD_SCORE_V1_VERSION } from './lead-score-v1.constants';
import {
  mapProspectToLeadScoreV1Input,
  type ProspectLeadScoreAggregate,
} from './lead-score-v1.input-mapper';
import type { ProspectLeadScoreSummaryDto } from '../dto/prospect-response.dto';
import type { LeadScoreV1EngagementSignals, LeadScoreV1Result } from './lead-score-v1.types';

const ACTIVE_PROSPECT_WHERE = { archivedAt: null } satisfies Prisma.ProspectWhereInput;

const LEAD_SCORE_INCLUDE = {
  companyIdentity: true,
  locations: { orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }] },
  contacts: { orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }] },
  digitalPresence: true,
  fleetProfile: true,
  currentAdmittedSnapshot: { include: { sources: true } },
} satisfies Prisma.ProspectInclude;

export type ProspectLeadScoreTrigger =
  | 'manual_recalculate'
  | 'research_admission'
  | 'import_confirm'
  | 'ai_research_apply'
  | 'crm_activity';

export type PersistedProspectLeadScore = {
  id: string;
  prospectId: string;
  version: string;
  leadScore: number;
  researchConfidenceScore: number;
  economic: number;
  digital: number;
  completeness: number;
  marketPlausibility: number;
  engagement: number;
  explainability: Prisma.JsonValue;
  triggerSource: ProspectLeadScoreTrigger;
  calculatedAt: Date;
};

export function mapPersistedProspectLeadScore(
  row: PersistedProspectLeadScore,
): ProspectLeadScoreSummaryDto {
  return {
    id: row.id,
    version: row.version,
    leadScore: row.leadScore,
    researchConfidenceScore: row.researchConfidenceScore,
    economic: row.economic,
    digital: row.digital,
    completeness: row.completeness,
    marketPlausibility: row.marketPlausibility,
    engagement: row.engagement,
    calculatedAt: row.calculatedAt,
    explainability: row.explainability,
  };
}

@Injectable()
export class ProspectLeadScoreService {
  constructor(private readonly prisma: PrismaService) {}

  async findLatestForProspect(prospectId: string): Promise<PersistedProspectLeadScore | null> {
    const row = await this.prisma.prospectLeadScore.findFirst({
      where: { prospectId },
      orderBy: { calculatedAt: 'desc' },
    });
    return row
      ? {
          ...row,
          triggerSource: row.triggerSource as ProspectLeadScoreTrigger,
        }
      : null;
  }

  async recalculateAndPersist(
    prospectId: string,
    trigger: ProspectLeadScoreTrigger,
    engagementOverride?: LeadScoreV1EngagementSignals,
  ): Promise<LeadScoreV1Result & { id: string; calculatedAt: Date }> {
    const prospect = await this.prisma.prospect.findFirst({
      where: { id: prospectId, ...ACTIVE_PROSPECT_WHERE },
      include: LEAD_SCORE_INCLUDE,
    });
    if (!prospect) {
      throw new NotFoundException('Prospect not found');
    }

    const engagement =
      engagementOverride ??
      (await this.resolveEngagementSignals(prospectId, prospect.lastContactedAt));
    const input = mapProspectToLeadScoreV1Input(
      prospect as ProspectLeadScoreAggregate,
      engagement,
    );
    const result = calculateLeadScoreV1(input);

    const saved = await this.prisma.prospectLeadScore.create({
      data: {
        prospectId,
        version: LEAD_SCORE_V1_VERSION,
        leadScore: result.leadScore,
        researchConfidenceScore: result.researchConfidenceScore,
        economic: result.economic,
        digital: result.digital,
        completeness: result.completeness,
        marketPlausibility: result.marketPlausibility,
        engagement: result.engagement,
        explainability: result.explainability as Prisma.InputJsonValue,
        triggerSource: trigger,
      },
    });

    return { ...result, id: saved.id, calculatedAt: saved.calculatedAt };
  }

  async scheduleRecalculateForProspectIds(
    prospectIds: Iterable<string>,
    trigger: ProspectLeadScoreTrigger,
  ): Promise<void> {
    for (const prospectId of prospectIds) {
      try {
        await this.recalculateAndPersist(prospectId, trigger);
      } catch {
        // Best-effort derived metric — admission must not fail on score errors.
      }
    }
  }

  private async resolveEngagementSignals(
    prospectId: string,
    lastContactedAt: Date | null,
  ): Promise<LeadScoreV1EngagementSignals> {
    const since = new Date();
    since.setUTCDate(since.getUTCDate() - 90);

    const [activityCountLast90Days, latest] = await Promise.all([
      this.prisma.prospectActivity.count({
        where: { prospectId, occurredAt: { gte: since } },
      }),
      this.prisma.prospectActivity.findFirst({
        where: { prospectId },
        orderBy: { occurredAt: 'desc' },
        select: { occurredAt: true },
      }),
    ]);

    return {
      activityCountLast90Days,
      lastActivityAt: latest?.occurredAt ?? null,
      lastContactedAt,
    };
  }
}