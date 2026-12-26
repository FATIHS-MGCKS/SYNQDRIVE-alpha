import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Injectable, InternalServerErrorException } from '@nestjs/common';
import Ajv2020, { type ErrorObject } from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { PRS_RESEARCH_CSV_CONTRACT_VERSION } from './prospect-legacy-row-mapper';
import {
  PRS_RESEARCH_CSV_SCHEMA_FIXTURE_RELATIVE,
  PRS_RESEARCH_CSV_TEMPLATE_COLUMN_COUNT,
} from './prospects-research-csv-template.constants';
import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { normalizeResearchCsvRow } from './prospects-research-csv-normalize';
import {
  detectCsvDelimiter,
  parseCsvRecords,
  stripUtf8Bom,
  type ProspectsResearchCsvDelimiter,
} from './prospects-research-csv-parse.util';
import type {
  ProspectsResearchCsvParseIssue,
  ProspectsResearchCsvParseOptions,
  ProspectsResearchCsvParseOutcome,
  ProspectsResearchCsvParsedRow,
} from './prospects-research-csv-parse.types';

function resolveSchemaPath(): string {
  let dir = __dirname;
  for (let depth = 0; depth < 10; depth++) {
    const candidate = join(dir, PRS_RESEARCH_CSV_SCHEMA_FIXTURE_RELATIVE);
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new InternalServerErrorException('PRS_RESEARCH_CSV_SCHEMA_UNAVAILABLE');
}

function schemaErrorsToIssues(
  rowNumber: number,
  errors: ErrorObject[] | null | undefined,
): ProspectsResearchCsvParseIssue[] {
  if (!errors?.length) {
    return [
      {
        code: 'PRS_CSV_ROW_SCHEMA',
        message: 'Row failed schema validation',
        rowNumber,
      },
    ];
  }
  return errors.map((err) => ({
    code: 'PRS_CSV_ROW_SCHEMA' as const,
    message: err.message ?? 'Schema validation failed',
    rowNumber,
    path: err.instancePath || undefined,
    column: err.instancePath?.replace(/^\//, '').split('/')[0],
  }));
}

@Injectable()
export class ProspectsResearchCsvParseService {
  private cachedCanonicalHeaderNames: readonly string[] | null = null;
  private cachedValidateRow:
    | ((data: Record<string, unknown>) => boolean)
    | null = null;
  private cachedValidateErrors: ErrorObject[] | null = null;

  constructor(
    private readonly templateHeaders: ProspectsResearchCsvTemplateService,
  ) {}

  getCanonicalHeaderNames(): readonly string[] {
    if (this.cachedCanonicalHeaderNames) return this.cachedCanonicalHeaderNames;
    const names = this.templateHeaders.getHeaderLine().split(',');
    this.cachedCanonicalHeaderNames = names;
    return names;
  }

  private getRowValidator(): (data: Record<string, unknown>) => boolean {
    if (this.cachedValidateRow) return this.cachedValidateRow;
    const schema = JSON.parse(readFileSync(resolveSchemaPath(), 'utf8')) as object;
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    this.cachedValidateRow = (data: Record<string, unknown>) => {
      const ok = validate(data);
      this.cachedValidateErrors = validate.errors ?? null;
      return ok;
    };
    return this.cachedValidateRow;
  }

  parseUtf8(
    content: string,
    options: ProspectsResearchCsvParseOptions = {},
  ): ProspectsResearchCsvParseOutcome {
    const trimmed = stripUtf8Bom(content).trimEnd();
    if (!trimmed.trim()) {
      return {
        contractVersion: PRS_RESEARCH_CSV_CONTRACT_VERSION,
        delimiter: ',',
        header: {
          names: [],
          canonicalNames: this.getCanonicalHeaderNames(),
          errors: [
            {
              code: 'PRS_CSV_EMPTY_INPUT',
              message: 'CSV input is empty',
            },
          ],
          warnings: [],
        },
        rows: [],
      };
    }

    const canonicalNames = this.getCanonicalHeaderNames();
    const firstLineEnd = trimmed.search(/\r?\n/);
    const headerLine =
      firstLineEnd === -1 ? trimmed : trimmed.slice(0, firstLineEnd);
    const delimiter: ProspectsResearchCsvDelimiter =
      options.delimiter && options.delimiter !== 'auto'
        ? options.delimiter
        : detectCsvDelimiter(headerLine);

    let records: string[][];
    try {
      records = parseCsvRecords(trimmed, delimiter);
    } catch {
      return {
        contractVersion: PRS_RESEARCH_CSV_CONTRACT_VERSION,
        delimiter,
        header: {
          names: [],
          canonicalNames,
          errors: [
            {
              code: 'PRS_CSV_PARSE_FAILED',
              message: 'CSV parse failed (unterminated quoted field)',
            },
          ],
          warnings: [],
        },
        rows: [],
      };
    }

    if (records.length === 0) {
      return {
        contractVersion: PRS_RESEARCH_CSV_CONTRACT_VERSION,
        delimiter,
        header: {
          names: [],
          canonicalNames,
          errors: [
            {
              code: 'PRS_CSV_EMPTY_INPUT',
              message: 'CSV contains no records',
            },
          ],
          warnings: [],
        },
        rows: [],
      };
    }

    const headerErrors: ProspectsResearchCsvParseIssue[] = [];
    const headerWarnings: ProspectsResearchCsvParseIssue[] = [];
    const headerNames = records[0]!.map((h) => h.trim());

    if (headerNames.length !== PRS_RESEARCH_CSV_TEMPLATE_COLUMN_COUNT) {
      headerErrors.push({
        code: 'PRS_CSV_HEADER_COLUMN_COUNT',
        message: `Header has ${headerNames.length} columns; expected ${PRS_RESEARCH_CSV_TEMPLATE_COLUMN_COUNT}`,
      });
    }

    const canonicalSet = new Set(canonicalNames);
    const headerSet = new Set(headerNames);
    const unknownColumns = headerNames.filter((name) => !canonicalSet.has(name));
    if (unknownColumns.length > 0) {
      const issue: ProspectsResearchCsvParseIssue = {
        code: 'PRS_CSV_HEADER_UNKNOWN_COLUMN',
        message: `Unknown columns: ${unknownColumns.join(', ')}`,
      };
      if (options.strictHeaders) {
        headerErrors.push(issue);
      } else {
        headerWarnings.push(issue);
      }
    }

    if (options.strictHeaders) {
      const missing = canonicalNames.filter((name) => !headerSet.has(name));
      if (missing.length > 0) {
        headerErrors.push({
          code: 'PRS_CSV_HEADER_STRICT_MISMATCH',
          message: `Missing required header columns: ${missing.join(', ')}`,
        });
      }
      const orderMismatch =
        headerNames.length === canonicalNames.length &&
        headerNames.some((name, idx) => name !== canonicalNames[idx]);
      if (orderMismatch) {
        headerErrors.push({
          code: 'PRS_CSV_HEADER_STRICT_MISMATCH',
          message: 'Header column order does not match canonical template',
        });
      }
    }

    const schemaRequired = ['company_name', 'business_type'] as const;
    for (const required of schemaRequired) {
      if (!headerSet.has(required)) {
        headerErrors.push({
          code: 'PRS_CSV_HEADER_MISSING_REQUIRED',
          message: `Required column "${required}" missing from header`,
          column: required,
        });
      }
    }

    const knownHeaderIndexes = headerNames
      .map((name, index) => ({ name, index }))
      .filter(({ name }) => canonicalSet.has(name));

    const validateRow = this.getRowValidator();
    const rows: ProspectsResearchCsvParsedRow[] = [];

    for (let i = 1; i < records.length; i++) {
      const cells = records[i]!;
      const rowNumber = i;
      const rowErrors: ProspectsResearchCsvParseIssue[] = [];

      if (cells.length !== headerNames.length) {
        rowErrors.push({
          code: 'PRS_CSV_ROW_COLUMN_COUNT',
          message: `Row has ${cells.length} cells; header defines ${headerNames.length}`,
          rowNumber,
        });
      }

      const raw: Record<string, string> = {};
      for (const { name, index } of knownHeaderIndexes) {
        raw[name] = cells[index] ?? '';
      }

      const normalized = normalizeResearchCsvRow(raw);
      const validSchema = rowErrors.length === 0 && validateRow(normalized);
      if (!validSchema && rowErrors.length === 0) {
        rowErrors.push(...schemaErrorsToIssues(rowNumber, this.cachedValidateErrors));
      }

      rows.push({
        rowNumber,
        raw,
        normalized,
        valid: rowErrors.length === 0,
        errors: rowErrors,
      });
    }

    return {
      contractVersion: PRS_RESEARCH_CSV_CONTRACT_VERSION,
      delimiter,
      header: {
        names: headerNames,
        canonicalNames,
        errors: headerErrors,
        warnings: headerWarnings,
      },
      rows,
    };
  }
}