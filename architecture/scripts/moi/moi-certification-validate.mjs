#!/usr/bin/env node
/**
 * Post-retirement: ledger + governance validators only (no LITE-04 tabletop harness).
 */
import { execSync } from 'node:child_process';

execSync('node architecture/scripts/moi/moi-ledger-validate.mjs', { stdio: 'inherit' });
execSync('node architecture/scripts/moi/verify-moi-runtime-retired.mjs', { stdio: 'inherit' });
execSync('node architecture/scripts/moi/moi-security-validate.mjs', { stdio: 'inherit' });
console.log('moi-certification-validate: OK (governance-only)');