/**
 * MOI dual-mode resolution (LITE-03). Fail-closed on privileged merge unless explicitly allowed.
 */
import {
  ENV_MOI_KILL_SWITCH,
  ENV_MOI_MODE,
  ENV_MOI_SHADOW_MODE,
  MOI_MODE_LEGACY,
  MOI_MODE_NORMAL,
  MOI_MODE_SHADOW,
  parseKillSwitch,
} from './mode-constants.mjs';

/**
 * @param {{ moiMode?: string, killSwitch?: boolean, shadowMode?: boolean }} [overrides]
 */
export function resolveOperationalMode(overrides = {}) {
  const killSwitch =
    overrides.killSwitch ?? parseKillSwitch(process.env[ENV_MOI_KILL_SWITCH]);
  const shadowMode =
    overrides.shadowMode ?? process.env[ENV_MOI_SHADOW_MODE] !== '0';

  if (killSwitch) {
    return {
      mode: MOI_MODE_LEGACY,
      shadowMode: true,
      privilegedMergeAllowed: false,
      reason: 'kill_switch',
    };
  }

  const modeRaw = (overrides.moiMode ?? process.env[ENV_MOI_MODE] ?? '')
    .trim()
    .toUpperCase();

  if (modeRaw === MOI_MODE_NORMAL || modeRaw === 'MOI_NORMAL_MODE') {
    return {
      mode: MOI_MODE_NORMAL,
      shadowMode: false,
      privilegedMergeAllowed: false,
      reason: 'normal_mode_not_activated_lite04',
    };
  }

  if (shadowMode || modeRaw === MOI_MODE_SHADOW || modeRaw === '') {
    return {
      mode: MOI_MODE_SHADOW,
      shadowMode: true,
      privilegedMergeAllowed: false,
      reason: 'shadow_default',
    };
  }

  if (modeRaw === MOI_MODE_LEGACY || modeRaw === 'LEGACY') {
    return {
      mode: MOI_MODE_LEGACY,
      shadowMode: true,
      privilegedMergeAllowed: false,
      reason: 'legacy_explicit',
    };
  }

  return {
    mode: MOI_MODE_LEGACY,
    shadowMode: true,
    privilegedMergeAllowed: false,
    reason: 'unknown_mode_fail_closed',
  };
}

export function assertPrivilegedMergeAllowed(context = 'merge') {
  const op = resolveOperationalMode();
  if (op.privilegedMergeAllowed) return op;
  throw new Error(
    `LITE-03: privileged merge denied (${context}); mode=${op.mode}; reason=${op.reason}`,
  );
}

export function integrationPathLabel() {
  const op = resolveOperationalMode();
  if (op.mode === MOI_MODE_LEGACY) return 'legacy-fallback';
  if (op.mode === MOI_MODE_SHADOW) return 'shadow';
  return 'blocked-normal-pending-lite04';
}