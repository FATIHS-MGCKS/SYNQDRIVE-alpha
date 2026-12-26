export type ProspectsResearchCsvParseIssueCode =
  | 'PRS_CSV_HEADER_COLUMN_COUNT'
  | 'PRS_CSV_HEADER_UNKNOWN_COLUMN'
  | 'PRS_CSV_HEADER_STRICT_MISMATCH'
  | 'PRS_CSV_HEADER_MISSING_REQUIRED'
  | 'PRS_CSV_ROW_COLUMN_COUNT'
  | 'PRS_CSV_ROW_SCHEMA'
  | 'PRS_CSV_PARSE_FAILED'
  | 'PRS_CSV_EMPTY_INPUT'
  | 'CRM_FIELD_PROTECTED'
  | 'PRS_CSV_BATCH_ROW_LIMIT';

export type ProspectsResearchCsvParseIssue = {
  code: ProspectsResearchCsvParseIssueCode;
  message: string;
  rowNumber?: number;
  column?: string;
  /** JSON Schema instance path when applicable */
  path?: string;
};

export type ProspectsResearchCsvParseOptions = {
  /** When true, unknown header columns fail the parse (default: warn + ignore). */
  strictHeaders?: boolean;
  delimiter?: ',' | ';' | 'auto';
};

export type ProspectsResearchCsvParsedRow = {
  /** 1-based data row index (first row after header = 1). */
  rowNumber: number;
  raw: Record<string, string>;
  normalized: Record<string, unknown>;
  valid: boolean;
  errors: ProspectsResearchCsvParseIssue[];
};

export type ProspectsResearchCsvParseOutcome = {
  contractVersion: string;
  delimiter: ',' | ';';
  header: {
    names: string[];
    canonicalNames: readonly string[];
    errors: ProspectsResearchCsvParseIssue[];
    warnings: ProspectsResearchCsvParseIssue[];
  };
  rows: ProspectsResearchCsvParsedRow[];
};