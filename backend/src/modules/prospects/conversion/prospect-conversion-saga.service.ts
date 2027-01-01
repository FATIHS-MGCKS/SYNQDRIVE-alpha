import { ConflictException, Inject, Injectable } from '@nestjs/common';
import {
  ProspectConversionAttemptStatus,
  ProspectConversionRoute,
  ProspectStatus,
  type Prisma,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type { OrganizationDuplicateCheckDto } from '@modules/organizations/dto/organization-duplicate-check.dto';
import { PrismaService } from '@shared/database/prisma.service';
import {
  acquirePgAdvisoryXactLock64,
  prospectConversionGlobalOrgCreateLockKey,
} from '@shared/database/pg-advisory-lock.util';
import { applyConversionOrganizationIdentityPatch } from './prospect-conversion-org-identity-patch';
import type { ProspectConversionOrganizationCreateHandoff } from './prospect-conversion.types';
import { mapProspectToConversionOrganizationFields } from './prospect-conversion-field-mapping';
import {
  PROSPECT_CONVERSION_ORGANIZATIONS_PORT,
  type ProspectConversionOrganizationsPort,
} from './prospect-conversion-organizations.port';
import { routeProspectConversionDuplicateOutcome } from './prospect-conversion-routing';
import type { ProspectConversionRouteDecision } from './prospect-conversion.types';

const ACTIVE_PROSPECT_WHERE = { archivedAt: null } satisfies Prisma.ProspectWhereInput;

const CONVERSION_PROSPECT_INCLUDE = {
  companyIdentity: true,
  locations: { orderBy: [{ isPrimary: 'desc' as const }, { createdAt: 'asc' as const }] },
} satisfies Prisma.ProspectInclude;

export type ProspectConversionSagaRunInput = {
  prospectId: string;
  conversionIdempotencyKey: string;
  initiatedByUserId?: string | null;
  /**
   * Required to invoke `createWithAdmin` (Organizations onboarding requires admin user).
   * Omitted in production P7-001 — create deferred to PRS-U-P7-006 invite handoff.
   */
  organizationCreateHandoff?: ProspectConversionOrganizationCreateHandoff;
};

export type ProspectConversionSagaSteps1To4Result = {
  attemptId: string;
  currentStep: 'field_mapping';
  routeDecision: ProspectConversionRouteDecision;
  fieldMap: ReturnType<typeof mapProspectToConversionOrganizationFields>;
};

export type ProspectConversionCreatePathResult =
  | {
      kind: 'linked';
      organizationId: string;
      attemptId: string;
    }
  | {
      kind: 'created';
      organizationId: string;
      attemptId: string;
    }
  | {
      kind: 'blocked';
      attemptId: string;
      errorCode: string;
      reason: string;
    }
  | {
      kind: 'deferred';
      attemptId: string;
      errorCode: 'PRS_CONVERSION_ADMIN_HANDOFF_DEFERRED_P7_006';
      reason: 'ADMIN_HANDOFF_DEFERRED_P7_006';
    };

@Injectable()
export class ProspectConversionSagaService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PROSPECT_CONVERSION_ORGANIZATIONS_PORT)
    private readonly organizationsPort: ProspectConversionOrganizationsPort,
  ) {}

  /**
   * Contract steps 1–4: initiate → duplicate-check → branch → field-mapping hooks.
   * Does not finalize prospect CONVERTED — production HTTP convert remains fail-closed.
   */
  async runSteps1Through4(
    input: ProspectConversionSagaRunInput,
  ): Promise<ProspectConversionSagaSteps1To4Result> {
    const prospect = await this.prisma.prospect.findFirst({
      where: { id: input.prospectId, ...ACTIVE_PROSPECT_WHERE },
      include: CONVERSION_PROSPECT_INCLUDE,
    });
    if (!prospect) {
      throw new ConflictException('Prospect not found');
    }
    if (prospect.status === ProspectStatus.CONVERTED) {
      throw new ConflictException('Prospect already converted');
    }

    const existing = await this.prisma.prospectConversionAttempt.findUnique({
      where: { idempotencyKey: input.conversionIdempotencyKey },
    });
    if (existing?.status === ProspectConversionAttemptStatus.SUCCEEDED && existing.organizationId) {
      const fieldMap = mapProspectToConversionOrganizationFields(prospect);
      return {
        attemptId: existing.id,
        currentStep: 'field_mapping',
        routeDecision: {
          route: ProspectConversionRoute.LINK_EXISTING,
          organizationId: existing.organizationId,
          duplicate: {
            outcome: 'MATCH_UNIQUE',
            checkId: existing.duplicateCheckId ?? randomUUID(),
            normalized: {
              legalNameNormalized: null,
              domainNormalized: null,
              phoneE164Normalized: null,
              vatIdNormalized: null,
              taxIdNormalized: null,
              addressNormalized: null,
            },
            candidates: [
              {
                organizationId: existing.organizationId,
                companyName: prospect.companyName,
                legalCompanyName: null,
                status: 'ACTIVE',
                matchKinds: ['vat'],
                scoreBand: 'strong',
              },
            ],
          },
        },
        fieldMap,
      };
    }

    let attempt = existing;
    if (!attempt) {
      attempt = await this.prisma.prospectConversionAttempt.create({
        data: {
          id: randomUUID(),
          prospectId: input.prospectId,
          idempotencyKey: input.conversionIdempotencyKey,
          status: ProspectConversionAttemptStatus.INITIATED,
          currentStep: 'initiate',
          initiatedByUserId: input.initiatedByUserId ?? null,
        },
      });
    }

    const fieldMap = mapProspectToConversionOrganizationFields(prospect);
    const duplicateDto = fieldMap.duplicateCheckInput as OrganizationDuplicateCheckDto;

    const duplicate = await this.organizationsPort.duplicateCheck(duplicateDto, {
      actorUserId: input.initiatedByUserId,
      idempotencyKey: input.conversionIdempotencyKey,
    });

    attempt = await this.prisma.prospectConversionAttempt.update({
      where: { id: attempt.id },
      data: {
        status: ProspectConversionAttemptStatus.DUPLICATE_CHECKED,
        currentStep: 'duplicate_check',
        duplicateCheckId: duplicate.checkId,
        duplicateCheckOutcome: duplicate.outcome,
      },
    });

    const routeDecision = routeProspectConversionDuplicateOutcome(duplicate, input.prospectId);

    await this.prisma.prospectConversionAttempt.update({
      where: { id: attempt.id },
      data: {
        status: ProspectConversionAttemptStatus.ROUTED,
        currentStep: 'branch',
        route: routeDecision.route,
        errorCode:
          routeDecision.route === ProspectConversionRoute.BLOCKED_MANUAL
            ? routeDecision.errorCode
            : null,
        ...(routeDecision.route === ProspectConversionRoute.BLOCKED_MANUAL
          ? {
              errorDetail: {
                reason: routeDecision.reason,
                candidateOrganizationIds: duplicate.candidates.map((c) => c.organizationId),
              },
            }
          : {}),
      },
    });

    return {
      attemptId: attempt.id,
      currentStep: 'field_mapping',
      routeDecision,
      fieldMap,
    };
  }

  /**
   * NO_MATCH create path with DB advisory lock + in-flight attempt guard.
   * LINK_EXISTING resolves without org create. Never uses prisma.organization.create in prospects.
   */
  async executeRoutedOrganizationResolution(
    input: ProspectConversionSagaRunInput,
    steps: ProspectConversionSagaSteps1To4Result,
  ): Promise<ProspectConversionCreatePathResult> {
    const { routeDecision, attemptId, fieldMap } = steps;

    if (routeDecision.route === ProspectConversionRoute.LINK_EXISTING) {
      await this.prisma.prospectConversionAttempt.update({
        where: { id: attemptId },
        data: {
          status: ProspectConversionAttemptStatus.LINK_PENDING,
          currentStep: 'link_existing',
          organizationId: routeDecision.organizationId,
        },
      });
      return { kind: 'linked', organizationId: routeDecision.organizationId, attemptId };
    }

    if (routeDecision.route === ProspectConversionRoute.BLOCKED_MANUAL) {
      await this.prisma.prospectConversionAttempt.update({
        where: { id: attemptId },
        data: {
          status: ProspectConversionAttemptStatus.FAILED,
          currentStep: 'blocked_manual',
        },
      });
      return {
        kind: 'blocked',
        attemptId,
        errorCode: routeDecision.errorCode,
        reason: routeDecision.reason,
      };
    }

    const duplicateCtx = {
      actorUserId: input.initiatedByUserId,
      idempotencyKey: input.conversionIdempotencyKey,
    };
    const duplicateDto = fieldMap.duplicateCheckInput as OrganizationDuplicateCheckDto;

    return this.prisma.$transaction(async (tx) => {
      await acquirePgAdvisoryXactLock64(tx, prospectConversionGlobalOrgCreateLockKey());

      const recheck = await this.organizationsPort.duplicateCheckInTransaction(
        tx,
        duplicateDto,
        duplicateCtx,
      );
      const reroute = routeProspectConversionDuplicateOutcome(recheck, input.prospectId);

      if (reroute.route === ProspectConversionRoute.LINK_EXISTING) {
        await tx.prospectConversionAttempt.update({
          where: { id: attemptId },
          data: {
            status: ProspectConversionAttemptStatus.LINK_PENDING,
            currentStep: 'link_existing_after_recheck',
            organizationId: reroute.organizationId,
            duplicateCheckId: recheck.checkId,
            duplicateCheckOutcome: recheck.outcome,
          },
        });
        return { kind: 'linked' as const, organizationId: reroute.organizationId, attemptId };
      }

      if (reroute.route === ProspectConversionRoute.BLOCKED_MANUAL) {
        await tx.prospectConversionAttempt.update({
          where: { id: attemptId },
          data: {
            status: ProspectConversionAttemptStatus.FAILED,
            currentStep: 'blocked_manual_after_recheck',
            errorCode: reroute.errorCode,
            errorDetail: { reason: reroute.reason },
          },
        });
        return {
          kind: 'blocked' as const,
          attemptId,
          errorCode: reroute.errorCode,
          reason: reroute.reason,
        };
      }

      if (!input.organizationCreateHandoff) {
        await tx.prospectConversionAttempt.update({
          where: { id: attemptId },
          data: {
            status: ProspectConversionAttemptStatus.ROUTED,
            currentStep: 'awaiting_admin_handoff_p7_006',
            errorCode: 'PRS_CONVERSION_ADMIN_HANDOFF_DEFERRED_P7_006',
            errorDetail: {
              reason: 'OrganizationsService.createWithAdmin requires admin user — PRS-U-P7-006',
            },
          },
        });
        return {
          kind: 'deferred' as const,
          attemptId,
          errorCode: 'PRS_CONVERSION_ADMIN_HANDOFF_DEFERRED_P7_006' as const,
          reason: 'ADMIN_HANDOFF_DEFERRED_P7_006' as const,
        };
      }

      await tx.prospectConversionAttempt.update({
        where: { id: attemptId },
        data: {
          status: ProspectConversionAttemptStatus.CREATE_IN_PROGRESS,
          currentStep: 'create_organization',
        },
      });

      const org = await this.organizationsPort.createWithAdmin(
        {
          orgData: fieldMap.organizationCreatePayload,
          adminData: input.organizationCreateHandoff.adminData,
        },
        { actorUserId: input.initiatedByUserId ?? null },
      );

      await applyConversionOrganizationIdentityPatch(
        tx,
        org.organization.id,
        fieldMap.organizationCreatePayload,
      );

      await tx.prospectConversionAttempt.update({
        where: { id: attemptId },
        data: {
          status: ProspectConversionAttemptStatus.SUCCEEDED,
          currentStep: 'create_organization_done',
          organizationId: org.organization.id,
        },
      });

      return { kind: 'created' as const, organizationId: org.organization.id, attemptId };
    });
  }
}