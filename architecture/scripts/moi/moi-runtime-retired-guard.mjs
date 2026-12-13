/**
 * Fail-closed guard for retired MOI custom merge runtime (Owner decision 2026-12-13).
 */
export const MOI_RETIREMENT_DECISION_PATH =
  'architecture/merge-orchestration-infrastructure/decisions/DECISION_MOI_RETIREMENT_2026-12-13.md';

/** Runtime entrypoints that must not run after retirement (except unit tests with explicit opt-in). */
export function assertMoiRuntimeAllowed(caller) {
  if (process.env.MOI_RUNTIME_TEST_OPT_IN === '1') return;
  if (process.env.MOI_RUNTIME_OVERRIDE_RETIREMENT === '1') {
    throw new Error(`${caller}: MOI_RUNTIME_OVERRIDE_RETIREMENT is forbidden outside local tests`);
  }
  throw new Error(
    `${caller}: MOI custom merge runtime is RETIRED. See ${MOI_RETIREMENT_DECISION_PATH}`,
  );
}