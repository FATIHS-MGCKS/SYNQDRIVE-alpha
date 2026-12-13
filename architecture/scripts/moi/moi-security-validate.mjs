#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { verifyWorkflowSupersedePolicy } from './workflow-supersede-policy.mjs';

execSync('node architecture/scripts/moi/verify-moi-runtime-retired.mjs', { stdio: 'inherit' });
execSync('node architecture/scripts/moi/workflow-credential-audit.mjs', {
  stdio: 'inherit',
});
verifyWorkflowSupersedePolicy();
console.log('moi-security-validate: OK (ledger governance; MOI runtime retired)');