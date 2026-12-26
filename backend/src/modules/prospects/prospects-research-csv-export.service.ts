import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  mapLegacyProspectRowToCanonicalV1,
  type ProspectLegacyCsvRowPayloadV1,
} from './prospect-legacy-row-mapper';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { serializeResearchCsvUtf8 } from './prospects-research-csv-serialize.util';

const ACTIVE_PROSPECT_WHERE = { archivedAt: null } satisfies Prisma.ProspectWhereInput;

const EXPORT_LIST_INCLUDE = {
  currentAdmittedSnapshot: {
    select: { rowPayload: true },
  },
} satisfies Prisma.ProspectInclude;

@Injectable()
export class ProspectsResearchCsvExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly template: ProspectsResearchCsvTemplateService,
  ) {}

  async getResearchExportUtf8Bytes(): Promise<Buffer> {
    const headerLine = this.template.getHeaderLine();
    const headers = headerLine.split(',');

    const prospects = await this.prisma.prospect.findMany({
      where: ACTIVE_PROSPECT_WHERE,
      include: EXPORT_LIST_INCLUDE,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    await this.ensureExportRecordRefs(prospects);

    const rows: ProspectLegacyCsvRowPayloadV1[] = prospects.map((prospect) => {
      const serverExportRef = prospect.exportRecordRef!;
      const basePayload = this.resolveRowPayload(prospect);
      return {
        ...basePayload,
        export_record_ref: serverExportRef,
      };
    });

    const normalizedRows = rows.map((payload) => this.projectPayloadToHeaderOrder(headers, payload));
    const csvUtf8 = serializeResearchCsvUtf8(headerLine, normalizedRows);
    return Buffer.from(csvUtf8, 'utf8');
  }

  private resolveRowPayload(
    prospect: Prisma.ProspectGetPayload<{ include: typeof EXPORT_LIST_INCLUDE }>,
  ): ProspectLegacyCsvRowPayloadV1 {
    const snapshotPayload = prospect.currentAdmittedSnapshot?.rowPayload;
    if (snapshotPayload && typeof snapshotPayload === 'object' && !Array.isArray(snapshotPayload)) {
      return snapshotPayload as ProspectLegacyCsvRowPayloadV1;
    }
    return mapLegacyProspectRowToCanonicalV1(prospect).rowPayload;
  }

  private projectPayloadToHeaderOrder(
    headers: string[],
    payload: ProspectLegacyCsvRowPayloadV1,
  ): Record<string, string | number | null> {
    const out: Record<string, string | number | null> = {};
    for (const header of headers) {
      const value = payload[header as keyof ProspectLegacyCsvRowPayloadV1];
      if (value === undefined) {
        out[header] = null;
      } else {
        out[header] = value as string | number | null;
      }
    }
    return out;
  }

  private async ensureExportRecordRefs(
    prospects: Array<{ id: string; exportRecordRef: string | null }>,
  ): Promise<void> {
    const missing = prospects.filter((p) => !p.exportRecordRef?.trim());
    if (missing.length === 0) return;

    for (const prospect of missing) {
      const updated = await this.prisma.prospect.update({
        where: { id: prospect.id },
        data: { exportRecordRef: `prs-exp-export:${randomUUID()}` },
        select: { exportRecordRef: true },
      });
      prospect.exportRecordRef = updated.exportRecordRef;
    }
  }
}