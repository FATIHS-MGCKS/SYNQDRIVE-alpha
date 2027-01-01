/** Admin list contract — mirrors backend ProspectListItemDto (PRS-U-P3-003). */

export type ApiProspectStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'QUALIFIED'
  | 'NEGOTIATION'
  | 'CONVERTED'
  | 'LOST';

export type ApiProspectPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export type ApiBusinessType = 'RENTAL' | 'FLEET' | 'TAXI' | 'LOGISTICS' | 'OTHER';

export interface ProspectListItemDto {
  id: string;
  companyName: string;
  businessType: ApiBusinessType;
  status: ApiProspectStatus;
  priority: ApiProspectPriority;
  city?: string | null;
  country?: string | null;
  email?: string | null;
  phone?: string | null;
  assignedToUserId?: string | null;
  lastContactedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Primary location projection from `ProspectLocation` (map list mode). */
  primaryLatitude?: number | null;
  primaryLongitude?: number | null;
}

/** Detail aggregate — mirrors backend ProspectDetailDto (PRS-U-P3-003 / P5-002 UI). */
export interface ProspectDetailDto extends ProspectListItemDto {
  website?: string | null;
  contactName?: string | null;
  fleetSizeEstimate?: number | null;
  notes?: string | null;
  lockVersion: number;
  convertedOrgId?: string | null;
}

export interface PaginatedProspectsList {
  data: ProspectListItemDto[];
  meta: {
    total: number;
    limit: number;
    page?: number;
    totalPages?: number;
    nextCursor?: string | null;
  };
}

export interface ListProspectsParams {
  page?: number;
  limit?: number;
  cursor?: string;
  status?: ApiProspectStatus;
  priority?: ApiProspectPriority;
  businessType?: ApiBusinessType;
  search?: string;
}

const BUSINESS_TYPE_LABEL: Record<ApiBusinessType, string> = {
  RENTAL: 'Rental',
  FLEET: 'Fleet',
  TAXI: 'Taxi',
  LOGISTICS: 'Logistics',
  OTHER: 'Other',
};

const BUSINESS_TYPE_FROM_LABEL: Record<string, ApiBusinessType> = Object.fromEntries(
  Object.entries(BUSINESS_TYPE_LABEL).map(([k, v]) => [v, k as ApiBusinessType]),
) as Record<string, ApiBusinessType>;

/** English canonical label for filters/parsing; display via `prospectBusinessTypeTranslationKey` + `t()`. */
export function formatProspectBusinessType(value: ApiBusinessType): string {
  return BUSINESS_TYPE_LABEL[value] ?? value;
}

export function parseProspectBusinessTypeFilter(label: string): ApiBusinessType | undefined {
  if (label === 'all') return undefined;
  if (BUSINESS_TYPE_FROM_LABEL[label]) return BUSINESS_TYPE_FROM_LABEL[label];
  const upper = label.toUpperCase().replace(/\s+/g, '_');
  if (upper in BUSINESS_TYPE_LABEL) return upper as ApiBusinessType;
  return undefined;
}

/** English canonical label for status-tone helpers; display via `prospectStatusTranslationKey` + `t()`. */
export function formatProspectStatus(status: ApiProspectStatus): string {
  switch (status) {
    case 'NEW':
      return 'New';
    case 'CONTACTED':
      return 'Contacted';
    case 'QUALIFIED':
      return 'Qualified';
    case 'NEGOTIATION':
      return 'Negotiation';
    case 'CONVERTED':
      return 'Converted';
    case 'LOST':
      return 'Lost';
    default:
      return status;
  }
}

/** English canonical label for priority-tone helpers; display via `prospectPriorityTranslationKey` + `t()`. */
export function formatProspectPriority(priority: ApiProspectPriority): string {
  switch (priority) {
    case 'LOW':
      return 'Low';
    case 'MEDIUM':
      return 'Medium';
    case 'HIGH':
      return 'High';
    case 'URGENT':
      return 'Urgent';
    default:
      return priority;
  }
}

const UI_STATUS_TO_API: Partial<Record<string, ApiProspectStatus>> = {
  New: 'NEW',
  Contacted: 'CONTACTED',
  Qualified: 'QUALIFIED',
  Converted: 'CONVERTED',
  Negotiation: 'NEGOTIATION',
  Lost: 'LOST',
};

export function parseProspectStatusFilter(uiStatus: string): ApiProspectStatus | undefined {
  if (uiStatus === 'all') return undefined;
  return UI_STATUS_TO_API[uiStatus];
}

/** UI-only lifecycle labels without API enum — client filter only. */
export function isClientOnlyProspectStatusFilter(uiStatus: string): boolean {
  return (
    uiStatus !== 'all' &&
    !UI_STATUS_TO_API[uiStatus]
  );
}

export function parseProspectPriorityFilter(uiPriority: string): ApiProspectPriority | undefined {
  if (uiPriority === 'all') return undefined;
  const map: Record<string, ApiProspectPriority> = {
    Low: 'LOW',
    Medium: 'MEDIUM',
    High: 'HIGH',
    Urgent: 'URGENT',
  };
  return map[uiPriority];
}

/** Mirrors backend ProspectsResearchCsvParseIssue (PRS-U-P4-003). */
export interface ProspectResearchCsvParseIssue {
  code: string;
  message: string;
  rowNumber?: number;
  column?: string;
  path?: string;
}

/** Mirrors backend ProspectsResearchCsvImportPreviewResponse (PRS-U-P4-003). */
export interface ProspectResearchCsvImportPreviewDto {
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
    errors: ProspectResearchCsvParseIssue[];
    warnings: ProspectResearchCsvParseIssue[];
  };
  rows: Array<{
    rowNumber: number;
    valid: boolean;
    normalized: Record<string, unknown>;
    errors: ProspectResearchCsvParseIssue[];
  }>;
  batchErrors: ProspectResearchCsvParseIssue[];
}

export const PROSPECT_RESEARCH_CSV_TEMPLATE_FILENAME =
  'synqdrive_prospects_research_template_v1.1.csv';

export interface ProspectAiResearchJobSummaryDto {
  id: string;
  prospectId: string;
  flow: string;
  inputRevision: string;
  status: string;
  summary: string | null;
  queuedAt: string;
  finishedAt: string | null;
}

export type ProspectAiOutreachChannel = 'email' | 'phone_script' | 'linkedin';
export type ProspectAiOutreachTemplateKey =
  | 'intro'
  | 'follow_up'
  | 'meeting_request'
  | 'value_proposition';

export interface ProspectAiResearchOutreachDraftDto {
  channel: ProspectAiOutreachChannel;
  templateKey: ProspectAiOutreachTemplateKey;
  subject: string | null;
  body: string;
  disclaimer: string | null;
}

export interface ProspectAiResearchJobDetailDto extends ProspectAiResearchJobSummaryDto {
  proposal: {
    schemaVersion: number;
    prospectId: string;
    flow: string;
    inputRevision: string;
    summary: string;
    fieldProposals: Array<{
      fieldKey: string;
      proposedValue: string;
      confidence: 'low' | 'medium' | 'high';
      rationale: string;
    }>;
    unresolvedFlags: string[];
    outreachDraft?: ProspectAiResearchOutreachDraftDto;
  } | null;
}

export interface ProspectAiOutreachDraftStartResultDto {
  admissionId: string;
  prospectId: string;
  flow: 'G';
  channel: ProspectAiOutreachChannel;
  templateKey: ProspectAiOutreachTemplateKey;
  enqueued: boolean;
  durableJobId: string;
}

export interface ProspectAiResearchApplyFieldDiff {
  fieldKey: string;
  currentValue: string | null;
  proposedValue: string;
  confidence: 'low' | 'medium' | 'high';
  rationale: string;
  status: 'ready' | 'blocked' | 'unchanged' | 'skipped';
  issueCode?: string;
  issueMessage?: string;
}

export interface ProspectAiResearchApplyPreviewDto {
  previewId: string;
  revisionToken: string;
  jobId: string;
  prospectId: string;
  lockVersion: number;
  proposalSummary: string;
  unresolvedFlags: string[];
  applyKind: 'prospect_fields' | 'outreach_activity_log';
  fields: ProspectAiResearchApplyFieldDiff[];
  outreachDraft: ProspectAiResearchOutreachDraftDto | null;
  blockedCount: number;
  readyCount: number;
}