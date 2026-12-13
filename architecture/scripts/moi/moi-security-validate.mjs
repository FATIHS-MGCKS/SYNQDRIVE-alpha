#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { verifyWorkflowSupersedePolicy } from './workflow-supersede-policy.mjs';
import { auditQueueCapability } from './queue-capability-audit.mjs';

execSync('node architecture/scripts/moi/ruleset-profile-validate.mjs', { stdio: 'inherit' });
execSync('node architecture/scripts/moi/ruleset-github-export-validate.mjs', {
  stdio: 'inherit',
});
execSync('node architecture/scripts/moi/workflow-credential-audit.mjs', { stdio: 'inherit' });
execSync('node architecture/scripts/moi/moi-auth-workflow-validate.mjs', { stdio: 'inherit' });

auditQueueCapability();
verifyWorkflowSupersedePolicy();
console.log('moi-security-validate: OK');