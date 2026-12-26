import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';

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