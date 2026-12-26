import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';
import { ProspectsResearchCsvImportConfirmService } from './prospects-research-csv-import-confirm.service';
import { ProspectsResearchCsvExportService } from './prospects-research-csv-export.service';
import { ProspectsResearchCsvImportBatchService } from './prospects-research-csv-import-batch.service';

/** Minimal stub for ProspectsController HTTP security test modules. */
export const prospectsResearchCsvTemplateServiceStub: Pick<
  ProspectsResearchCsvTemplateService,
  'getHeaderLine' | 'getHeaderRowUtf8Bytes'
> = {
  getHeaderLine: () => 'external_research_namespace',
  getHeaderRowUtf8Bytes: () => Buffer.from('external_research_namespace\n', 'utf8'),
};

export const prospectsResearchCsvTemplateServiceProvider = {
  provide: ProspectsResearchCsvTemplateService,
  useValue: prospectsResearchCsvTemplateServiceStub,
};

export const prospectsResearchCsvImportPreviewServiceStub: Pick<
  ProspectsResearchCsvImportPreviewService,
  'previewUtf8'
> = {
  previewUtf8: () => ({
    previewId: 'preview-stub',
    revisionToken: 'stub-revision',
    contractVersion: '1.1.0-draft',
    delimiter: ',',
    summary: {
      totalRows: 0,
      validRows: 0,
      invalidRows: 0,
      headerErrorCount: 0,
      headerWarningCount: 0,
    },
    header: { names: [], errors: [], warnings: [] },
    rows: [],
    batchErrors: [],
  }),
};

export const prospectsResearchCsvImportPreviewServiceProvider = {
  provide: ProspectsResearchCsvImportPreviewService,
  useValue: prospectsResearchCsvImportPreviewServiceStub,
};

export const prospectsResearchCsvImportConfirmServiceStub: Pick<
  ProspectsResearchCsvImportConfirmService,
  'confirm'
> = {
  confirm: async () => ({
    batchId: 'batch-stub',
    previewId: 'preview-stub',
    revisionToken: 'stub-revision',
    idempotencyKey: 'stub-idem',
    summary: { admitted: 0, skipped: 0, errors: 0, total: 0 },
    rows: [],
  }),
};

export const prospectsResearchCsvImportConfirmServiceProvider = {
  provide: ProspectsResearchCsvImportConfirmService,
  useValue: prospectsResearchCsvImportConfirmServiceStub,
};

export const prospectsResearchCsvExportServiceStub: Pick<
  ProspectsResearchCsvExportService,
  'getResearchExportUtf8Bytes'
> = {
  getResearchExportUtf8Bytes: async () =>
    Buffer.from('external_research_namespace,export_record_ref\nns,prs-exp-stub\n', 'utf8'),
};

export const prospectsResearchCsvExportServiceProvider = {
  provide: ProspectsResearchCsvExportService,
  useValue: prospectsResearchCsvExportServiceStub,
};

export const prospectsResearchCsvImportBatchServiceStub: Pick<
  ProspectsResearchCsvImportBatchService,
  'listBatches'
> = {
  listBatches: async () => ({
    data: [],
    meta: { limit: 20, nextCursor: null },
  }),
};

export const prospectsResearchCsvImportBatchServiceProvider = {
  provide: ProspectsResearchCsvImportBatchService,
  useValue: prospectsResearchCsvImportBatchServiceStub,
};