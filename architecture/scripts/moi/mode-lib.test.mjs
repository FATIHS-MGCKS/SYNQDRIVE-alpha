import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveOperationalMode,
  integrationPathLabel,
  assertPrivilegedMergeAllowed,
} from './mode-lib.mjs';
import {
  ENV_MOI_KILL_SWITCH,
  ENV_MOI_MODE,
  ENV_MOI_SHADOW_MODE,
  MOI_MODE_LEGACY,
  MOI_MODE_SHADOW,
} from './mode-constants.mjs';

describe('mode-lib', () => {
  it('defaults to shadow fail-closed', () => {
    const prev = { ...process.env };
    delete process.env[ENV_MOI_KILL_SWITCH];
    delete process.env[ENV_MOI_MODE];
    process.env[ENV_MOI_SHADOW_MODE] = '1';
    const op = resolveOperationalMode();
    assert.equal(op.mode, MOI_MODE_SHADOW);
    assert.equal(op.privilegedMergeAllowed, false);
    process.env = prev;
  });

  it('kill switch forces legacy path', () => {
    const prev = process.env[ENV_MOI_KILL_SWITCH];
    process.env[ENV_MOI_KILL_SWITCH] = '1';
    const op = resolveOperationalMode();
    assert.equal(op.mode, MOI_MODE_LEGACY);
    assert.equal(integrationPathLabel(), 'legacy-fallback');
    if (prev === undefined) delete process.env[ENV_MOI_KILL_SWITCH];
    else process.env[ENV_MOI_KILL_SWITCH] = prev;
  });

  it('normal mode blocked until LITE-04', () => {
    const op = resolveOperationalMode({
      moiMode: 'MOI_NORMAL_MODE',
      killSwitch: false,
      shadowMode: false,
    });
    assert.equal(op.privilegedMergeAllowed, false);
    assert.match(op.reason, /lite04/);
  });

  it('assertPrivilegedMergeAllowed throws', () => {
    assert.throws(() => assertPrivilegedMergeAllowed('test'), /privileged merge denied/);
  });
});