import type { ProspectImportBatchStatus } from '@prisma/client';
import type { ProspectsResearchCsvImportConfirmRowReport } from './prospects-research-csv-import-confirm.types';

export type ProspectImportBatchSummary = {
  admitted: number;
  skipped: number;
  errors: number;
  total: number;
};

export type ProspectImportBatchListItem = {
  batchId: string;
  idempotencyKey: string;
  status: ProspectImportBatchStatus;
  previewId: string;
  revisionToken: string;
  contractVersion: string;
  contentSha256: string | null;
  externalResearchNamespace: string | null;
  summary: ProspectImportBatchSummary;
  createdByUserId: string | null;
  committedAt: string | null;
  createdAt: string;
};

export type ProspectImportBatchListResult = {
  data: ProspectImportBatchListItem[];
  meta: {
    limit: number;
    nextCursor: string | null;
  };
};

export type ProspectImportBatchDetailItem = ProspectImportBatchListItem & {
  rows: ProspectsResearchCsvImportConfirmRowReport[];
};