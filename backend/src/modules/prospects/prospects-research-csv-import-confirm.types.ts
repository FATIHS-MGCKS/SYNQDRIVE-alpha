export type ProspectsResearchCsvImportConfirmRowStatus = 'success' | 'skip' | 'error';

export type ProspectsResearchCsvImportConfirmRowOutcomeCode =
  | 'ADMITTED_CREATE'
  | 'ADMITTED_UPDATE'
  | 'ROW_VALIDATION_FAILED'
  | 'CRM_FIELD_PROTECTED'
  | 'ENTITY_AMBIGUOUS'
  | 'CONTACT_BLOCKED'
  | 'IMPORT_ROW_SKIPPED';

export type ProspectsResearchCsvImportConfirmRowReport = {
  rowNumber: number;
  status: ProspectsResearchCsvImportConfirmRowStatus;
  code?: ProspectsResearchCsvImportConfirmRowOutcomeCode;
  prospectId?: string;
  message?: string;
};

export type ProspectsResearchCsvImportConfirmResponse = {
  batchId: string;
  previewId: string;
  revisionToken: string;
  idempotencyKey: string;
  summary: {
    admitted: number;
    skipped: number;
    errors: number;
    total: number;
  };
  rows: ProspectsResearchCsvImportConfirmRowReport[];
};