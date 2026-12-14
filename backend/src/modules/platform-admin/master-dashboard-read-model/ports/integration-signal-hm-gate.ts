/** HM dashboard signal gate — fail-closed until plan admission + explicit producer mode. */

export type HmMasterDashboardSignalGateMode = 'blocked_external' | 'producer';

export function resolveHmMasterDashboardSignalGateMode(
  env: NodeJS.ProcessEnv = process.env,
): HmMasterDashboardSignalGateMode {
  const raw = env.HM_MASTER_DASHBOARD_SIGNAL_GATE_MODE ?? 'blocked_external';
  return raw === 'producer' ? 'producer' : 'blocked_external';
}

export function isHmMasterDashboardSignalProducerEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return resolveHmMasterDashboardSignalGateMode(env) === 'producer';
}