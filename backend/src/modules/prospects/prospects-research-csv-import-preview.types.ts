import type { ProspectsResearchCsvParseIssue, ProspectsResearchCsvParsedRow } from './prospects-research-csv-parse.types';

export type ProspectsResearchCsvImportPreviewRow = {
  rowNumber: number;
  valid: boolean;
  normalized: Record<string, unknown>;
  errors: ProspectsResearchCsvParseIssue[];
};

export type ProspectsResearchCsvImportPreviewResponse = {
  previewId: string;
  revisionToken: string;
  contractVersion: string;
  delimiter: ',' | ';';
  summary: {
    totalRows: number;
    validRows: number;
    invalidRows: number;
    headerErrorCount: number;
    headerWarningCount: number;
  };
  header: {
    names: string[];
    errors: ProspectsResearchCsvParseIssue[];
    warnings: ProspectsResearchCsvParseIssue[];
  };
  rows: ProspectsResearchCsvImportPreviewRow[];
  batchErrors: ProspectsResearchCsvParseIssue[];
};