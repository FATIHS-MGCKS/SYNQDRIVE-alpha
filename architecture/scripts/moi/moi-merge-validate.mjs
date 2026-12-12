#!/usr/bin/env node
import { verifyWorkflowSupersedePolicy } from './workflow-supersede-policy.mjs';
import { auditQueueCapability } from './queue-capability-audit.mjs';

auditQueueCapability();
verifyWorkflowSupersedePolicy();
console.log('moi-merge-validate: OK');