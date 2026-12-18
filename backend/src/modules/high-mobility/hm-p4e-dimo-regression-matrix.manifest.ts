/**
 * HM-P4-E — pinned VO-5B / HM P3–P4 regression + DIMO unchanged inventory.
 * CI gate: `HM_P4E_DIMO_REGRESSION_MATRIX_PG=1` (PG smoke).
 */
import {
  HM_P3E_PINNED_NPM_SCRIPTS,
  HM_P3E_VO5B_ENV_GATES,
} from './hm-p3e-regression-matrix.manifest';

/** VO-5B exports — P3-E gates plus P4-E matrix gate */
export const HM_P4E_VO5B_ENV_GATES = [
  ...HM_P3E_VO5B_ENV_GATES,
  'HM_P4E_DIMO_REGRESSION_MATRIX_PG',
] as const;

/** npm scripts that must exist and stay scheduled from VO-5B (P3-E superset + P4-A..D + P4-E guards) */
export const HM_P4E_PINNED_NPM_SCRIPTS = [
  ...HM_P3E_PINNED_NPM_SCRIPTS,
  'test:high-mobility:p4a-mapping-contract:unit',
  'test:high-mobility:p4b-current-state:postgres',
  'test:high-mobility:p4c-clickhouse-history:integration',
  'test:high-mobility:p4d-retention-delete:postgres',
  'test:high-mobility:p4d-clickhouse-delete:integration',
  'test:high-mobility:p4e-dimo-regression-matrix:unit',
  'test:high-mobility:p4e-dimo-regression-matrix:postgres',
] as const;

/** Shell helpers invoked from `vo5b-vehicle-onboarding-postgres-ci.sh` (not npm script keys) */
export const HM_P4E_VO5B_BASH_INVOCATIONS = [
  'hm-p4c-clickhouse-history-ci.sh',
  'hm-p4d-clickhouse-delete-ci.sh',
] as const;

/** Repository paths inventoried for DIMO unchanged posture (file presence) */
export const HM_P4E_DIMO_INVENTORY_REL_PATHS = [
  'src/modules/dimo/dimo-source-link-reactivation-fsd-fence.postgres.integration.spec.ts',
  'src/modules/clickhouse/clickhouse-telemetry.service.ts',
  'src/modules/clickhouse/migrations/001_initial_schema.sql',
  'src/modules/clickhouse/migrations/008_hm_telemetry_observations.sql',
] as const;