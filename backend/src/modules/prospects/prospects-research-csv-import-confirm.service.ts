import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import {
  ProspectImportBatchStatus,
  ProspectResearchSnapshotStatus,
  type Prisma,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { findProspectCrmProtectedImportKeys } from './dto/prospect-crm-field-policy';
import type { ConfirmResearchCsvImportDto } from './dto/confirm-research-csv-import.dto';
import { buildResearchCsvAdmissionPlan, type ResearchCsvAdmissionPlan } from './prospects-research-csv-import-canonical';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';
import type { ProspectsResearchCsvImportPreviewResponse } from './prospects-research-csv-import-preview.types';
import { ProspectsResearchCsvImportBatchService } from './prospects-research-csv-import-batch.service';
import type {
  ProspectsResearchCsvImportConfirmResponse,
  ProspectsResearchCsvImportConfirmRowReport,
} from './prospects-research-csv-import-confirm.types';
import { ProspectsEntityResolutionService } from './prospects-entity-resolution.service';
import type { ProspectEntityResolutionCandidate } from './prospects-entity-resolution.types';
import { prospectEntityResolutionRawFromResearchRow } from './prospects-entity-resolution-normalize';
import { ProspectGeocodeJobProducerService } from './geocode/prospect-geocode-job.producer.service';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';

const ACTIVE_PROSPECT_WHERE = { archivedAt: null } satisfies Prisma.ProspectWhereInput;

const IDEMPOTENCY_WAIT_MS = 15_000;
const IDEMPOTENCY_POLL_MS = 50;
const CONFIRM_TRANSACTION_MAX_WAIT_MS = 10_000;
const CONFIRM_TRANSACTION_TIMEOUT_MS = 120_000;

class ImportIdempotencyReplaySignal {
  constructor(readonly response: ProspectsResearchCsvImportConfirmResponse) {}
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: string }).code === 'P2002'
  );
}

function inferExternalResearchNamespace(
  previewRows: Array<{ normalized: Record<string, unknown> }>,
): string | null {
  for (const row of previewRows) {
    const ns = row.normalized.external_research_namespace;
    if (typeof ns === 'string' && ns.trim()) return ns.trim();
  }
  return null;
}

@Injectable()
export class ProspectsResearchCsvImportConfirmService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly previewService: ProspectsResearchCsvImportPreviewService,
    private readonly entityResolution: ProspectsEntityResolutionService,
    private readonly batchService: ProspectsResearchCsvImportBatchService,
    private readonly prospectGeocodeJobs: ProspectGeocodeJobProducerService,
    private readonly prospectLeadScores: ProspectLeadScoreService,
  ) {}

  async confirm(
    body: ConfirmResearchCsvImportDto,
    idempotencyKey: string,
    actorUserId?: string,
  ): Promise<ProspectsResearchCsvImportConfirmResponse> {
    const trimmedKey = idempotencyKey?.trim();
    if (!trimmedKey) {
      throw new BadRequestException({
        code: 'IDEMPOTENCY_KEY_REQUIRED',
        message: 'Idempotency-Key header is required for import confirm',
      });
    }

    const replay = await this.loadDurableReplay(trimmedKey);
    if (replay) return replay;

    const stored = this.previewService.getStoredPreview(body.previewId);
    if (!stored) {
      throw new ConflictException({
        code: 'IMPORT_STALE_PREVIEW',
        message: 'Import preview expired or unknown; upload and preview again',
      });
    }
    if (stored.revisionToken !== body.revisionToken) {
      throw new ConflictException({
        code: 'IMPORT_STALE_PREVIEW',
        message: 'Import preview revision does not match; preview changed since confirmation',
      });
    }

    const preview = stored.response;
    if (preview.header.errors.length > 0 || preview.batchErrors.length > 0) {
      throw new BadRequestException({
        code: 'IMPORT_PREVIEW_NOT_CONFIRMABLE',
        message: 'Import preview has header or batch errors and cannot be confirmed',
      });
    }

    const batchMeta = {
      idempotencyKey: trimmedKey,
      previewId: body.previewId,
      revisionToken: body.revisionToken,
      contractVersion: preview.contractVersion,
      contentSha256: stored.contentSha256,
      externalResearchNamespace: inferExternalResearchNamespace(preview.rows),
      actorUserId,
    };

    try {
      const response = await this.prisma.$transaction(
        async (tx) => this.runConfirmInTransaction(tx, body, preview, trimmedKey, batchMeta),
        {
          maxWait: CONFIRM_TRANSACTION_MAX_WAIT_MS,
          timeout: CONFIRM_TRANSACTION_TIMEOUT_MS,
        },
      );
      await this.scheduleGeocodeForAdmittedProspects(response);
      await this.scheduleLeadScoreForAdmittedProspects(response);
      return response;
    } catch (err) {
      if (err instanceof ImportIdempotencyReplaySignal) return err.response;
      if (isUniqueViolation(err)) {
        const replayAfterRace = await this.loadDurableReplay(trimmedKey);
        if (replayAfterRace) return replayAfterRace;
        throw new ConflictException({
          code: 'IMPORT_BATCH_IN_PROGRESS',
          message: 'Import with this idempotency key is already in progress; retry shortly',
        });
      }
      throw err;
    }
  }

  private async runConfirmInTransaction(
    tx: Prisma.TransactionClient,
    body: ConfirmResearchCsvImportDto,
    preview: ProspectsResearchCsvImportPreviewResponse,
    trimmedKey: string,
    batchMeta: {
      idempotencyKey: string;
      previewId: string;
      revisionToken: string;
      contractVersion: string;
      contentSha256: string;
      externalResearchNamespace: string | null;
      actorUserId?: string;
    },
  ): Promise<ProspectsResearchCsvImportConfirmResponse> {
    const existing = await tx.prospectImportBatch.findUnique({
      where: { idempotencyKey: trimmedKey },
    });
    if (existing?.status === ProspectImportBatchStatus.COMMITTED) {
      const parsed = this.batchService.parseStoredConfirmResponse(existing.confirmResponse);
      if (parsed) throw new ImportIdempotencyReplaySignal(parsed);
    }
    if (existing) {
      throw new ConflictException({
        code: 'IMPORT_BATCH_IN_PROGRESS',
        message: 'Import with this idempotency key is already in progress; retry shortly',
      });
    }

    const batch = await tx.prospectImportBatch.create({
      data: {
        idempotencyKey: batchMeta.idempotencyKey,
        status: ProspectImportBatchStatus.PROCESSING,
        previewId: batchMeta.previewId,
        revisionToken: batchMeta.revisionToken,
        contractVersion: batchMeta.contractVersion,
        contentSha256: batchMeta.contentSha256,
        externalResearchNamespace: batchMeta.externalResearchNamespace,
        createdByUserId: batchMeta.actorUserId,
      },
      select: { id: true },
    });

    const response = await this.executeAdmission(
      tx,
      body,
      preview,
      trimmedKey,
      batch.id,
      batchMeta.actorUserId,
    );
    await this.finalizeImportBatch(tx, batch.id, response);
    return response;
  }

  private async loadDurableReplay(
    idempotencyKey: string,
  ): Promise<ProspectsResearchCsvImportConfirmResponse | null> {
    const deadline = Date.now() + IDEMPOTENCY_WAIT_MS;
    while (true) {
      const batch = await this.prisma.prospectImportBatch.findUnique({
        where: { idempotencyKey },
      });
      if (!batch) return null;

      if (batch.status === ProspectImportBatchStatus.COMMITTED) {
        const parsed = this.batchService.parseStoredConfirmResponse(batch.confirmResponse);
        if (parsed) return parsed;
        return null;
      }

      if (batch.status === ProspectImportBatchStatus.FAILED) {
        const parsed = this.batchService.parseStoredConfirmResponse(batch.confirmResponse);
        if (parsed) return parsed;
        throw new ConflictException({
          code: 'IMPORT_BATCH_INCOMPLETE',
          message:
            'A prior import attempt did not complete durably; retry with the same Idempotency-Key',
        });
      }

      if (Date.now() >= deadline) {
        throw new ConflictException({
          code: 'IMPORT_BATCH_IN_PROGRESS',
          message: 'Import with this idempotency key is still processing; retry shortly',
        });
      }
      await new Promise((resolve) => setTimeout(resolve, IDEMPOTENCY_POLL_MS));
    }
  }

  private async executeAdmission(
    tx: Prisma.TransactionClient,
    body: ConfirmResearchCsvImportDto,
    preview: ProspectsResearchCsvImportPreviewResponse,
    trimmedKey: string,
    batchId: string,
    actorUserId?: string,
  ): Promise<ProspectsResearchCsvImportConfirmResponse> {
    const targetRowNumbers = body.rowNumbers?.length ? new Set(body.rowNumbers) : null;
    const reports: ProspectsResearchCsvImportConfirmRowReport[] = [];

    for (const previewRow of preview.rows) {
      if (targetRowNumbers && !targetRowNumbers.has(previewRow.rowNumber)) {
        continue;
      }

      if (!previewRow.valid) {
        const crm = previewRow.errors.find((e) => e.code === 'CRM_FIELD_PROTECTED');
        reports.push({
          rowNumber: previewRow.rowNumber,
          status: 'error',
          code: crm ? 'CRM_FIELD_PROTECTED' : 'ROW_VALIDATION_FAILED',
          message:
            previewRow.errors[0]?.message ??
            'Row failed validation in preview and cannot be admitted',
        });
        continue;
      }

      const crmViolations = findProspectCrmProtectedImportKeys(previewRow.normalized);
      if (crmViolations.length > 0) {
        reports.push({
          rowNumber: previewRow.rowNumber,
          status: 'error',
          code: 'CRM_FIELD_PROTECTED',
          message: `CRM-protected field "${crmViolations[0]!.field}" is not allowed on import`,
        });
        continue;
      }

      try {
        const admit = await this.admitValidRow(
          tx,
          previewRow.rowNumber,
          previewRow.normalized,
          actorUserId,
        );
        reports.push(admit);
      } catch (err) {
        reports.push({
          rowNumber: previewRow.rowNumber,
          status: 'error',
          code: 'IMPORT_ROW_SKIPPED',
          message: err instanceof Error ? err.message : String(err),
        });
      }
    }

    const summary = {
      admitted: reports.filter((r) => r.status === 'success').length,
      skipped: reports.filter((r) => r.status === 'skip').length,
      errors: reports.filter((r) => r.status === 'error').length,
      total: reports.length,
    };

    return {
      batchId,
      previewId: body.previewId,
      revisionToken: body.revisionToken,
      idempotencyKey: trimmedKey,
      summary,
      rows: reports,
    };
  }

  private async finalizeImportBatch(
    tx: Prisma.TransactionClient,
    batchId: string,
    response: ProspectsResearchCsvImportConfirmResponse,
  ): Promise<void> {
    await tx.prospectImportBatch.update({
      where: { id: batchId },
      data: {
        status: ProspectImportBatchStatus.COMMITTED,
        admittedCount: response.summary.admitted,
        skippedCount: response.summary.skipped,
        errorCount: response.summary.errors,
        totalRowCount: response.summary.total,
        confirmResponse: response as unknown as Prisma.InputJsonValue,
        committedAt: new Date(),
      },
    });

    if (response.rows.length > 0) {
      await tx.prospectImportRow.createMany({
        data: response.rows.map((row) => ({
          batchId,
          rowNumber: row.rowNumber,
          status: row.status,
          outcomeCode: row.code ?? null,
          message: row.message ?? null,
          prospectId: row.prospectId ?? null,
        })),
      });
    }
  }

  private async admitValidRow(
    tx: Prisma.TransactionClient,
    rowNumber: number,
    normalized: Record<string, unknown>,
    actorUserId?: string,
  ): Promise<ProspectsResearchCsvImportConfirmRowReport> {
    const plan = buildResearchCsvAdmissionPlan(normalized);

    const durableProspectId = await this.resolveDurableProspectId(tx, normalized);
    if (durableProspectId.kind === 'blocked') {
      return {
        rowNumber,
        status: 'error',
        code: 'CONTACT_BLOCKED',
        message: durableProspectId.reason,
      };
    }
    if (durableProspectId.kind === 'ambiguous') {
      return {
        rowNumber,
        status: 'error',
        code: 'ENTITY_AMBIGUOUS',
        message: 'Multiple prospects match entity resolution signals',
      };
    }

    if (durableProspectId.kind === 'unique') {
      await this.applyAdmissionToExistingProspect(
        tx,
        durableProspectId.prospectId,
        plan,
        actorUserId,
      );
      return {
        rowNumber,
        status: 'success',
        code: 'ADMITTED_UPDATE',
        prospectId: durableProspectId.prospectId,
      };
    }

    const createdId = await this.createProspectWithAdmission(tx, plan, actorUserId);
    return {
      rowNumber,
      status: 'success',
      code: 'ADMITTED_CREATE',
      prospectId: createdId,
    };
  }

  private async resolveDurableProspectId(
    tx: Prisma.TransactionClient,
    normalized: Record<string, unknown>,
  ): Promise<
    | { kind: 'unique'; prospectId: string }
    | { kind: 'ambiguous' }
    | { kind: 'blocked'; reason: string }
    | { kind: 'create' }
  > {
    const exportRef =
      typeof normalized.export_record_ref === 'string' ? normalized.export_record_ref.trim() : '';
    if (exportRef) {
      const byRef = await tx.prospect.findFirst({
        where: { exportRecordRef: exportRef, ...ACTIVE_PROSPECT_WHERE },
        select: { id: true },
      });
      if (byRef) return { kind: 'unique', prospectId: byRef.id };
    }

    const ns =
      typeof normalized.external_research_namespace === 'string'
        ? normalized.external_research_namespace.trim()
        : '';
    const eid =
      typeof normalized.external_research_id === 'string'
        ? normalized.external_research_id.trim()
        : '';
    if (ns && eid) {
      const byExternal = await tx.prospect.findFirst({
        where: {
          externalResearchNamespace: ns,
          externalResearchId: eid,
          ...ACTIVE_PROSPECT_WHERE,
        },
        select: { id: true },
      });
      if (byExternal) return { kind: 'unique', prospectId: byExternal.id };
    }

    const plan = buildResearchCsvAdmissionPlan(normalized);
    const candidates = await this.loadEntityResolutionCandidates(tx, plan);
    const resolution = this.entityResolution.classify(
      prospectEntityResolutionRawFromResearchRow(normalized),
      candidates,
    );

    if (resolution.outcome === 'MATCH_AMBIGUOUS') {
      return { kind: 'ambiguous' };
    }
    if (resolution.outcome === 'BLOCKED_SUPPRESSION') {
      return {
        kind: 'blocked',
        reason: resolution.suppressionReason ?? 'SUPPRESSED',
      };
    }
    if (resolution.outcome === 'MATCH_UNIQUE') {
      return { kind: 'unique', prospectId: resolution.matchedProspectIds[0]! };
    }

    return { kind: 'create' };
  }

  private async loadEntityResolutionCandidates(
    tx: Prisma.TransactionClient,
    plan: ResearchCsvAdmissionPlan,
  ): Promise<ProspectEntityResolutionCandidate[]> {
    const incoming = plan.resolutionSignals;
    const or: Prisma.ProspectCompanyIdentityWhereInput[] = [];
    if (incoming.vatIdNormalized) or.push({ vatIdNormalized: incoming.vatIdNormalized });
    if (incoming.domainNormalized) or.push({ domainNormalized: incoming.domainNormalized });
    if (incoming.legalNameNormalized) {
      or.push({ legalNameNormalized: incoming.legalNameNormalized });
    }
    if (incoming.phoneE164Normalized) {
      or.push({ phoneNormalized: incoming.phoneE164Normalized });
    }
    if (or.length === 0) return [];

    const rows = await tx.prospectCompanyIdentity.findMany({
      where: {
        OR: or,
        prospect: ACTIVE_PROSPECT_WHERE,
      },
      select: {
        prospectId: true,
        legalNameNormalized: true,
        domainNormalized: true,
        phoneNormalized: true,
        vatIdNormalized: true,
      },
    });

    return rows.map((row) => ({
      prospectId: row.prospectId,
      signals: {
        legalNameNormalized: row.legalNameNormalized,
        domainNormalized: row.domainNormalized,
        phoneE164Normalized: row.phoneNormalized,
        vatIdNormalized: row.vatIdNormalized,
        addressNormalized: null,
      },
      suppressed: false,
    }));
  }

  private async createProspectWithAdmission(
    tx: Prisma.TransactionClient,
    plan: ResearchCsvAdmissionPlan,
    actorUserId?: string,
  ): Promise<string> {
    const prospect = await tx.prospect.create({
      data: {
        ...plan.flatProspect,
        createdByUser: actorUserId ? { connect: { id: actorUserId } } : undefined,
        updatedByUser: actorUserId ? { connect: { id: actorUserId } } : undefined,
      },
    });

    await this.persistCanonicalSlices(tx, prospect.id, plan);
    const snapshotId = await this.appendAdmittedSnapshot(tx, prospect.id, plan);
    await tx.prospect.update({
      where: { id: prospect.id },
      data: { currentAdmittedSnapshotId: snapshotId },
    });
    return prospect.id;
  }

  private async applyAdmissionToExistingProspect(
    tx: Prisma.TransactionClient,
    prospectId: string,
    plan: ResearchCsvAdmissionPlan,
    actorUserId?: string,
  ): Promise<void> {
    const exists = await tx.prospect.findFirst({
      where: { id: prospectId, ...ACTIVE_PROSPECT_WHERE },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Matched prospect not found');

    await tx.prospect.update({
      where: { id: prospectId },
      data: {
        companyName: plan.flatProspect.companyName,
        businessType: plan.flatProspect.businessType,
        website: plan.flatProspect.website,
        phone: plan.flatProspect.phone,
        email: plan.flatProspect.email,
        contactName: plan.flatProspect.contactName,
        city: plan.flatProspect.city,
        country: plan.flatProspect.country,
        fleetSizeEstimate: plan.flatProspect.fleetSizeEstimate,
        notes: plan.flatProspect.notes,
        ...(actorUserId ? { updatedByUserId: actorUserId } : {}),
        lockVersion: { increment: 1 },
      },
    });

    await this.persistCanonicalSlices(tx, prospectId, plan);

    await tx.prospectResearchSnapshot.updateMany({
      where: {
        prospectId,
        status: ProspectResearchSnapshotStatus.ADMITTED,
      },
      data: {
        status: ProspectResearchSnapshotStatus.SUPERSEDED,
        supersededAt: new Date(),
      },
    });

    const snapshotId = await this.appendAdmittedSnapshot(tx, prospectId, plan);
    await tx.prospect.update({
      where: { id: prospectId },
      data: { currentAdmittedSnapshotId: snapshotId },
    });
  }

  private async scheduleGeocodeForAdmittedProspects(
    response: ProspectsResearchCsvImportConfirmResponse,
  ): Promise<void> {
    const prospectIds = this.admittedProspectIds(response);
    for (const prospectId of prospectIds) {
      await this.prospectGeocodeJobs.enqueuePrimaryLocationForProspect(prospectId);
    }
  }

  private async scheduleLeadScoreForAdmittedProspects(
    response: ProspectsResearchCsvImportConfirmResponse,
  ): Promise<void> {
    await this.prospectLeadScores.scheduleRecalculateForProspectIds(
      this.admittedProspectIds(response),
      'import_confirm',
    );
  }

  private admittedProspectIds(
    response: ProspectsResearchCsvImportConfirmResponse,
  ): Set<string> {
    const prospectIds = new Set<string>();
    for (const row of response.rows) {
      if (row.status === 'success' && row.prospectId) {
        prospectIds.add(row.prospectId);
      }
    }
    return prospectIds;
  }

  private async persistCanonicalSlices(
    tx: Prisma.TransactionClient,
    prospectId: string,
    plan: ResearchCsvAdmissionPlan,
  ): Promise<void> {
    await tx.prospectCompanyIdentity.upsert({
      where: { prospectId },
      create: { prospectId, ...plan.companyIdentity },
      update: plan.companyIdentity,
    });

    if (plan.primaryLocation) {
      const existingPrimary = await tx.prospectLocation.findFirst({
        where: { prospectId, isPrimary: true },
      });
      if (existingPrimary) {
        await tx.prospectLocation.update({
          where: { id: existingPrimary.id },
          data: plan.primaryLocation,
        });
      } else {
        await tx.prospectLocation.create({
          data: { prospectId, ...plan.primaryLocation },
        });
      }
    }

    if (plan.primaryContact) {
      const existingPrimary = await tx.prospectContact.findFirst({
        where: { prospectId, isPrimary: true },
      });
      if (existingPrimary) {
        await tx.prospectContact.update({
          where: { id: existingPrimary.id },
          data: plan.primaryContact,
        });
      } else {
        await tx.prospectContact.create({
          data: { prospectId, ...plan.primaryContact },
        });
      }
    }

    if (plan.digitalPresence) {
      await tx.prospectDigitalPresence.upsert({
        where: { prospectId },
        create: { prospectId, ...plan.digitalPresence },
        update: plan.digitalPresence,
      });
    }

    if (plan.fleetProfile) {
      await tx.prospectFleetProfile.upsert({
        where: { prospectId },
        create: { prospectId, ...plan.fleetProfile },
        update: plan.fleetProfile,
      });
    }
  }

  private async appendAdmittedSnapshot(
    tx: Prisma.TransactionClient,
    prospectId: string,
    plan: ResearchCsvAdmissionPlan,
  ): Promise<string> {
    const agg = await tx.prospectResearchSnapshot.aggregate({
      where: { prospectId },
      _max: { sequenceNumber: true },
    });
    const sequenceNumber = (agg._max.sequenceNumber ?? 0) + 1;
    const now = new Date();

    const snapshot = await tx.prospectResearchSnapshot.create({
      data: {
        prospectId,
        sequenceNumber,
        contractVersion: plan.snapshot.contractVersion,
        admissionSource: plan.snapshot.admissionSource,
        status: plan.snapshot.status,
        researchedAt: plan.snapshot.researchedAt,
        rowPayload: plan.snapshot.rowPayload as Prisma.InputJsonValue,
        contentSha256: plan.snapshot.contentSha256,
        admittedAt: now,
      },
    });

    return snapshot.id;
  }

  /** Stable fingerprint for tests/diagnostics. */
  fingerprintIdempotencyPayload(body: ConfirmResearchCsvImportDto): string {
    return createHash('sha256')
      .update(JSON.stringify(body))
      .digest('hex');
  }
}