/** MOI operational modes (MOI-OD-013). */

export const MOI_MODE_SHADOW = 'SHADOW';
export const MOI_MODE_LEGACY = 'LEGACY_FALLBACK_MODE';
export const MOI_MODE_NORMAL = 'MOI_NORMAL_MODE';

/** Env var names (Owner sets production values — O-09). */
export const ENV_MOI_MODE = 'MOI_MODE';
export const ENV_MOI_KILL_SWITCH = 'MOI_KILL_SWITCH';
export const ENV_MOI_SHADOW_MODE = 'MOI_SHADOW_MODE';

/** Kill switch engaged when variable is 1, true, or yes (case-insensitive). */
export function parseKillSwitch(raw) {
  if (raw === undefined || raw === null || raw === '') return false;
  const s = String(raw).trim().toLowerCase();
  return s === '1' || s === 'true' || s === 'yes' || s === 'on';
}