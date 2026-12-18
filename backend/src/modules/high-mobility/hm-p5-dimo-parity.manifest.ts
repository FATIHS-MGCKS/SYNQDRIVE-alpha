/**
 * HM-P5 — P4-E superset + connectivity regression pins (DIMO unchanged posture).
 */
import {
  HM_P4E_DIMO_INVENTORY_REL_PATHS,
  HM_P4E_PINNED_NPM_SCRIPTS,
  HM_P4E_VO5B_BASH_INVOCATIONS,
  HM_P4E_VO5B_ENV_GATES,
} from './hm-p4e-dimo-regression-matrix.manifest';

export const HM_P5_VO5B_ENV_GATES = [
  ...HM_P4E_VO5B_ENV_GATES,
  'HM_P5_CONNECTIVITY_PG',
] as const;

export const HM_P5_PINNED_NPM_SCRIPTS = [
  ...HM_P4E_PINNED_NPM_SCRIPTS,
  'test:high-mobility:p5-connectivity:unit',
  'test:high-mobility:p5-connectivity-downstream-negative:unit',
  'test:high-mobility:p5-dimo-parity:unit',
  'test:high-mobility:p5-dimo-parity:postgres',
  'test:high-mobility:p5-connectivity:postgres',
] as const;

export const HM_P5_VO5B_BASH_INVOCATIONS = [...HM_P4E_VO5B_BASH_INVOCATIONS] as const;

export const HM_P5_DIMO_INVENTORY_REL_PATHS = [
  ...HM_P4E_DIMO_INVENTORY_REL_PATHS,
  'src/modules/vehicles/connectivity/hm-connectivity-runtime.assembler.ts',
  'src/modules/dimo/device-connection-episode-resolution/vehicle-connectivity-runtime-projection.service.ts',
] as const;