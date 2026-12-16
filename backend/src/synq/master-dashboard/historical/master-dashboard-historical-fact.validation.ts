import Ajv2020 from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE } from './master-dashboard-historical.config';

export type MasterDashboardHistoricalFactRecordV1 = {
  factType: string;
  subjectId: string;
  observedAtUtc: string;
  reportingTimeZone?: string;
  value: Record<string, unknown>;
  sourceRevision?: string;
};

const repoRoot = join(process.cwd(), '..');
const schemaPath =
  'architecture/platform-admin/contracts/master-dashboard-v2/historical/historical-fact-record.v1.schema.json';

let validateRecord: ReturnType<Ajv2020['compile']> | null = null;

function getValidator() {
  if (!validateRecord) {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    const schema = JSON.parse(readFileSync(join(repoRoot, schemaPath), 'utf8')) as object;
    validateRecord = ajv.compile(schema);
  }
  return validateRecord;
}

export function validateMasterDashboardHistoricalFactRecordV1(
  input: unknown,
): input is MasterDashboardHistoricalFactRecordV1 {
  const validate = getValidator();
  return validate(input) === true;
}

/** P7-HIS-01: facts are stored as UTC instants; API contract uses Z-normalized ISO-8601. */
export function assertObservedAtUtcIsUtcInstant(observedAtUtc: string): void {
  const parsed = new Date(observedAtUtc);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('observedAtUtc must be a valid ISO-8601 timestamp');
  }
  if (!observedAtUtc.endsWith('Z')) {
    throw new Error('observedAtUtc must use UTC Z suffix for storage contract');
  }
}

export function normalizeHistoricalFactRecordV1(
  record: MasterDashboardHistoricalFactRecordV1,
): Required<Pick<MasterDashboardHistoricalFactRecordV1, 'reportingTimeZone'>> &
  MasterDashboardHistoricalFactRecordV1 {
  assertObservedAtUtcIsUtcInstant(record.observedAtUtc);
  return {
    ...record,
    reportingTimeZone: record.reportingTimeZone ?? MASTER_DASHBOARD_DEFAULT_REPORTING_TIME_ZONE,
  };
}