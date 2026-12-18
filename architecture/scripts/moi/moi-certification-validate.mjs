#!/usr/bin/env node
/**
 * Post-retirement: ledger + governance validators only (no LITE-04 tabletop harness).
 */
import { execSync } from 'node:child_process';
import { resolveValidateMode } from './moi-ledger-pr-policy.mjs';

if (process.env.MOI_GOVERNANCE_CI_BUNDLE_ATTEST === '1') {
  try {
    resolveValidateMode();
  } catch (err) {
    console.error(`moi-certification-validate: policy FAIL ${err.message || err}`);
    process.exit(1);
  }
  console.log('moi-certification-validate: OK (governance-only; bundle attestation)');
  process.exit(0);
}

let ledgerArgs = '';
try {
  const { mode } = resolveValidateMode();
  ledgerArgs = mode === 'fragments-only' ? '--layer-a-only' : '';
} catch (err) {
  console.error(`moi-certification-validate: policy FAIL ${err.message || err}`);
  process.exit(1);
}

execSync(`node architecture/scripts/moi/moi-ledger-validate.mjs ${ledgerArgs}`.trim(), {
  stdio: 'inherit',
});
execSync('node architecture/scripts/moi/verify-moi-runtime-retired.mjs', { stdio: 'inherit' });
execSync('node architecture/scripts/moi/moi-security-validate.mjs', { stdio: 'inherit' });
console.log('moi-certification-validate: OK (governance-only)');