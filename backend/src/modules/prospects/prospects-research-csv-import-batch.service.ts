import { Injectable } from '@nestjs/common';
import { ProspectImportBatchStatus, type Prisma } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import type { ListImportBatchesQueryDto } from './dto/list-import-batches-query.dto';
import { PROSPECT_DTO_LIMITS } from './dto/prospect-dto.constants';
import type {
  ProspectImportBatchDetailItem,
  ProspectImportBatchListItem,
  ProspectImportBatchListResult,
} from './prospects-research-csv-import-batch.types';
import type { ProspectsResearchCsvImportConfirmResponse } from './prospects-research-csv-import-confirm.types';

function batchToListItem(
  row: Prisma.ProspectImportBatchGetPayload<object>,
): ProspectImportBatchListItem {
  return {
    batchId: row.id,
    idempotencyKey: row.idempotencyKey,
    status: row.status,
    previewId: row.previewId,
    revisionToken: row.revisionToken,
    contractVersion: row.contractVersion,
    contentSha256: row.contentSha256,
    externalResearchNamespace: row.externalResearchNamespace,
    summary: {
      admitted: row.admittedCount,
      skipped: row.skippedCount,
      errors: row.errorCount,
      total: row.totalRowCount,
    },
    createdByUserId: row.createdByUserId,
    committedAt: row.committedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class ProspectsResearchCsvImportBatchService {
  constructor(private readonly prisma: PrismaService) {}

  async listBatches(query: ListImportBatchesQueryDto): Promise<ProspectImportBatchListResult> {
    const limit = Math.min(
      PROSPECT_DTO_LIMITS.listLimitMax,
      Math.max(1, query.limit ?? PROSPECT_DTO_LIMITS.listLimitDefault),
    );

    const where: Prisma.ProspectImportBatchWhereInput = {
      status: ProspectImportBatchStatus.COMMITTED,
    };

    if (query.cursor) {
      const anchor = await this.prisma.prospectImportBatch.findFirst({
        where: { id: query.cursor, status: ProspectImportBatchStatus.COMMITTED },
        select: { id: true, createdAt: true },
      });
      if (anchor) {
        where.OR = [
          { createdAt: { lt: anchor.createdAt } },
          { createdAt: anchor.createdAt, id: { lt: anchor.id } },
        ];
      }
    }

    const rows = await this.prisma.prospectImportBatch.findMany({
      where,
      take: limit + 1,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;

    return {
      data: pageRows.map(batchToListItem),
      meta: {
        limit,
        nextCursor: hasMore ? pageRows[pageRows.length - 1]?.id ?? null : null,
      },
    };
  }

  async findBatchDetail(batchId: string): Promise<ProspectImportBatchDetailItem | null> {
    const batch = await this.prisma.prospectImportBatch.findFirst({
      where: { id: batchId, status: ProspectImportBatchStatus.COMMITTED },
      include: {
        rows: { orderBy: { rowNumber: 'asc' } },
      },
    });
    if (!batch) return null;

    const item = batchToListItem(batch);
    const response = batch.confirmResponse as ProspectsResearchCsvImportConfirmResponse | null;
    const rowsFromJson = response?.rows;
    const rows =
      rowsFromJson ??
      batch.rows.map((r) => ({
        rowNumber: r.rowNumber,
        status: r.status as ProspectsResearchCsvImportConfirmResponse['rows'][0]['status'],
        code: r.outcomeCode as ProspectsResearchCsvImportConfirmResponse['rows'][0]['code'],
        message: r.message ?? undefined,
        prospectId: r.prospectId ?? undefined,
      }));

    return { ...item, rows };
  }

  parseStoredConfirmResponse(
    value: Prisma.JsonValue | null,
  ): ProspectsResearchCsvImportConfirmResponse | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return value as ProspectsResearchCsvImportConfirmResponse;
  }
}