import { ProspectsResearchCsvTemplateService } from './prospects-research-csv-template.service';
import { ProspectsResearchCsvImportPreviewService } from './prospects-research-csv-import-preview.service';
import { ProspectsResearchCsvImportConfirmService } from './prospects-research-csv-import-confirm.service';
import { ProspectsResearchCsvExportService } from './prospects-research-csv-export.service';
import { ProspectsResearchCsvImportBatchService } from './prospects-research-csv-import-batch.service';
import { ProspectAiResearchReviewService } from './ai-research/prospect-ai-research-review.service';
import { ProspectAiResearchApplyPreviewService } from './ai-research/prospect-ai-research-apply-preview.service';
import { ProspectAiResearchApplyConfirmService } from './ai-research/prospect-ai-research-apply-confirm.service';
import { ProspectAiResearchBatchAdmissionService } from './ai-research/prospect-ai-research-batch-admission.service';
import { ProspectAiResearchOutreachDraftAdmissionService } from './ai-research/prospect-ai-research-outreach-draft-admission.service';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { prospectLeadScoreServiceTestingStub } from './lead-score/prospect-lead-score.service.testing.stub';
import { prospectsLifecycleServiceProvider } from './lifecycle/prospect-lifecycle.service.testing.stub';
import { prospectsCrmActivitiesTasksServiceProvider } from './activities-tasks/prospect-crm-activities-tasks.service.testing.stub';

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

export const prospectsAiResearchReviewServiceProvider = {
  provide: ProspectAiResearchReviewService,
  useValue: {
    listReviewRequired: async () => [],
    getJob: async () => ({
      id: 'job-stub',
      prospectId: 'p-stub',
      flow: 'B',
      inputRevision: 'rev',
      status: 'REVIEW_REQUIRED',
      summary: null,
      queuedAt: new Date(0).toISOString(),
      finishedAt: null,
      proposal: null,
    }),
    rejectJob: async () => ({ jobId: 'job-stub', prospectId: 'p-stub', status: 'CANCELLED' as const }),
    assertApplySurfaceEnabled: () => undefined,
  },
};

export const prospectsAiResearchApplyPreviewServiceProvider = {
  provide: ProspectAiResearchApplyPreviewService,
  useValue: {
    previewApply: async () => ({
      previewId: 'preview-ai',
      revisionToken: 'a'.repeat(64),
      jobId: 'job-stub',
      prospectId: 'p-stub',
      lockVersion: 0,
      proposalSummary: 'stub',
      unresolvedFlags: [],
      fields: [],
      applyKind: 'prospect_fields' as const,
      outreachDraft: null,
      blockedCount: 0,
      readyCount: 0,
    }),
    getStoredPreview: () => undefined,
  },
};

export const prospectsAiResearchApplyConfirmServiceProvider = {
  provide: ProspectAiResearchApplyConfirmService,
  useValue: {
    confirm: async () => ({
      jobId: 'job-stub',
      prospectId: 'p-stub',
      status: 'COMPLETED' as const,
      idempotencyKey: 'idem-stub',
      applyKind: 'prospect_fields' as const,
      appliedFieldKeys: [],
      skippedFieldKeys: [],
      blockedFieldKeys: [],
      loggedActivityId: null,
    }),
  },
};

export const prospectsAiResearchOutreachDraftAdmissionServiceProvider = {
  provide: ProspectAiResearchOutreachDraftAdmissionService,
  useValue: {
    admitOutreachDraft: async () => ({
      admissionId: 'admit-stub',
      prospectId: 'p-stub',
      flow: 'G' as const,
      channel: 'email' as const,
      templateKey: 'intro' as const,
      inputRevision: 'G-outreach:email:intro:lv0',
      enqueued: true,
      durableJobId: 'job-stub',
      bullJobId: 'bull-stub',
      budgetReservationToken: null,
      estimatedReserveEurMicros: null,
    }),
  },
};

export const prospectsAiResearchBatchAdmissionServiceProvider = {
  provide: ProspectAiResearchBatchAdmissionService,
  useValue: {
    admitBatch: async () => ({
      batchId: 'batch-stub',
      flow: 'H' as const,
      requestedCount: 1,
      enqueuedCount: 1,
      skippedCount: 0,
      errorCount: 0,
      rows: [],
      budgetReservationToken: null,
      estimatedReserveEurMicros: null,
    }),
  },
};

export const prospectsLeadScoreServiceProvider = {
  provide: ProspectLeadScoreService,
  useValue: prospectLeadScoreServiceTestingStub(),
};

export { prospectsLifecycleServiceProvider, prospectsCrmActivitiesTasksServiceProvider };