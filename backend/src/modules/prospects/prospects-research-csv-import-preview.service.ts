import { createHash, randomUUID } from 'node:crypto';
import { Injectable, PayloadTooLargeException } from '@nestjs/common';
import { findProspectCrmProtectedImportKeys, PROSPECT_CRM_PROTECTED_ON_IMPORT } from './dto/prospect-crm-field-policy';
import type { ProspectsResearchCsvParseIssue } from './prospects-research-csv-parse.types';
import { ProspectsResearchCsvParseService } from './prospects-research-csv-parse.service';
import {
  PRS_RESEARCH_CSV_PREVIEW_MAX_BYTES,
  PRS_RESEARCH_CSV_PREVIEW_MAX_ROWS,
  PRS_RESEARCH_CSV_PREVIEW_TTL_MS,
} from './prospects-research-csv-import-preview.constants';
import type { ProspectsResearchCsvImportPreviewResponse } from './prospects-research-csv-import-preview.types';

type StoredPreview = {
  revisionToken: string;
  contentSha256: string;
  response: ProspectsResearchCsvImportPreviewResponse;
  expiresAt: number;
};

function findCrmProtectedHeaderColumns(headerNames: string[]): ProspectsResearchCsvParseIssue[] {
  const issues: ProspectsResearchCsvParseIssue[] = [];
  for (const name of headerNames) {
    if (PROSPECT_CRM_PROTECTED_ON_IMPORT.has(name)) {
      issues.push({
        code: 'CRM_FIELD_PROTECTED',
        message: `CRM-protected column "${name}" is not allowed in research CSV`,
        column: name,
      });
    }
  }
  return issues;
}

function stableRevisionPayload(
  response: Omit<ProspectsResearchCsvImportPreviewResponse, 'previewId' | 'revisionToken'>,
): string {
  return JSON.stringify(response);
}

@Injectable()
export class ProspectsResearchCsvImportPreviewService {
  private readonly previews = new Map<string, StoredPreview>();

  constructor(private readonly csvParse: ProspectsResearchCsvParseService) {}

  previewUtf8(content: string): ProspectsResearchCsvImportPreviewResponse {
    const byteLength = Buffer.byteLength(content, 'utf8');
    if (byteLength > PRS_RESEARCH_CSV_PREVIEW_MAX_BYTES) {
      throw new PayloadTooLargeException(
        `CSV exceeds maximum preview size of ${PRS_RESEARCH_CSV_PREVIEW_MAX_BYTES} bytes`,
      );
    }

    this.evictExpired();

    const parsed = this.csvParse.parseUtf8(content);
    const headerErrors = [...parsed.header.errors];
    const headerWarnings = [...parsed.header.warnings];
    headerErrors.push(...findCrmProtectedHeaderColumns(parsed.header.names));

    const batchErrors: ProspectsResearchCsvParseIssue[] = [];
    if (parsed.rows.length > PRS_RESEARCH_CSV_PREVIEW_MAX_ROWS) {
      batchErrors.push({
        code: 'PRS_CSV_BATCH_ROW_LIMIT',
        message: `CSV has ${parsed.rows.length} data rows; maximum is ${PRS_RESEARCH_CSV_PREVIEW_MAX_ROWS}`,
      });
    }

    const rows = parsed.rows.slice(0, PRS_RESEARCH_CSV_PREVIEW_MAX_ROWS).map((row) => {
      const errors: ProspectsResearchCsvParseIssue[] = [...row.errors];
      for (const violation of findProspectCrmProtectedImportKeys(row.normalized)) {
        errors.push({
          code: violation.code,
          message: `CRM-protected field "${violation.field}" is not allowed in research CSV`,
          rowNumber: row.rowNumber,
          column: violation.field,
        });
      }
      for (const violation of findProspectCrmProtectedImportKeys(row.raw)) {
        if (errors.some((e) => e.column === violation.field && e.code === violation.code)) {
          continue;
        }
        errors.push({
          code: violation.code,
          message: `CRM-protected field "${violation.field}" is not allowed in research CSV`,
          rowNumber: row.rowNumber,
          column: violation.field,
        });
      }
      const valid = errors.length === 0;
      return {
        rowNumber: row.rowNumber,
        valid,
        normalized: row.normalized,
        errors,
      };
    });

    let validRows = 0;
    for (const row of rows) {
      if (row.valid) validRows += 1;
    }

    const previewBody = {
      contractVersion: parsed.contractVersion,
      delimiter: parsed.delimiter,
      summary: {
        totalRows: parsed.rows.length,
        validRows,
        invalidRows: rows.length - validRows,
        headerErrorCount: headerErrors.length,
        headerWarningCount: headerWarnings.length,
      },
      header: {
        names: parsed.header.names,
        errors: headerErrors,
        warnings: headerWarnings,
      },
      rows,
      batchErrors,
    };

    const revisionToken = createHash('sha256')
      .update(stableRevisionPayload(previewBody))
      .digest('hex');
    const contentSha256 = createHash('sha256').update(content, 'utf8').digest('hex');
    const previewId = randomUUID();

    const response: ProspectsResearchCsvImportPreviewResponse = {
      previewId,
      revisionToken,
      ...previewBody,
    };

    this.previews.set(previewId, {
      revisionToken,
      contentSha256,
      response,
      expiresAt: Date.now() + PRS_RESEARCH_CSV_PREVIEW_TTL_MS,
    });

    return response;
  }

  getStoredPreview(previewId: string): StoredPreview | undefined {
    this.evictExpired();
    return this.previews.get(previewId);
  }

  private evictExpired(): void {
    const now = Date.now();
    for (const [id, entry] of this.previews) {
      if (entry.expiresAt <= now) {
        this.previews.delete(id);
      }
    }
  }
}