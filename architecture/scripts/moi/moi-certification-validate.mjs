#!/usr/bin/env node
/**
 * Post-retirement: ledger + governance validators only (no LITE-04 tabletop harness).
 */
import { execSync } from 'node:child_process';
import { resolveValidateMode } from './moi-ledger-pr-policy.mjs';

let ledgerArgs = '';
try {
  const { mode } = resolveValidateMode();
  if (mode === 'fragments-only') {
    ledgerArgs = '--layer-a-only';
  }
} catch {
  // Non-PR / local: full layer a+c
}

execSync(`node architecture/scripts/moi/moi-ledger-validate.mjs ${ledgerArgs}`.trim(), {
  stdio: 'inherit',
});
execSync('node architecture/scripts/moi/verify-moi-runtime-retired.mjs', { stdio: 'inherit' });
execSync('node architecture/scripts/moi/moi-security-validate.mjs', { stdio: 'inherit' });
console.log('moi-certification-validate: OK (governance-only)');