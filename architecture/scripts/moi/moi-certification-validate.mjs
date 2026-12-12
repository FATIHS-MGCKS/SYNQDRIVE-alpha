#!/usr/bin/env node
import { execSync } from 'node:child_process';

execSync('node architecture/scripts/moi/certification-harness.mjs', { stdio: 'inherit' });
execSync('node architecture/scripts/moi/acceptance-matrix-audit.mjs', { stdio: 'inherit' });
execSync('node architecture/scripts/moi/moi-ledger-validate.mjs', { stdio: 'inherit' });
execSync('node architecture/scripts/moi/moi-merge-validate.mjs', { stdio: 'inherit' });
execSync('node architecture/scripts/moi/moi-security-validate.mjs', { stdio: 'inherit' });
console.log('moi-certification-validate: OK');