#!/usr/bin/env node
/**
 * Ensures MOI App private key material is not referenced in untrusted pull_request workflows.
 */
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './intent-constants.mjs';

const WORKFLOWS = path.join(REPO_ROOT, '.github/workflows');
const FORBIDDEN_IN_PR = [
  'MOI_APP_PRIVATE_KEY',
  'secrets.MOI_APP_PRIVATE_KEY',
];

const TRUSTED_ONLY_WORKFLOWS = new Set([
  'moi-merge-integration.yml',
  'moi-reconcile.yml',
  'moi-merge-admission.yml',
  'moi-app-auth-validate.yml',
]);

const SECRET_CAPABLE_MOI = new Set([
  'moi-app-auth-validate.yml',
  'moi-merge-integration.yml',
]);

function assertsTrustedTriggersOnly(file, text, violations) {
  if (!SECRET_CAPABLE_MOI.has(file)) return;
  if (!text.includes('secrets.MOI_APP_PRIVATE_KEY')) return;
  const hasPr =
    text.includes('pull_request:') ||
    text.includes('pull_request ') ||
    text.includes('pull_request_target:');
  if (hasPr) {
    violations.push(`${file}: MOI_APP_PRIVATE_KEY must not appear in pull_request workflows`);
    return;
  }
  const hasDispatch = text.includes('workflow_dispatch');
  const hasMainPush = text.includes("branches:\n      - main") || text.includes('- main');
  if (!hasDispatch && !hasMainPush) {
    violations.push(`${file}: MOI_APP_PRIVATE_KEY workflows need workflow_dispatch and/or main push`);
  }
  if (file === 'moi-app-auth-validate.yml' && !text.includes('environment: moi-trusted-auth')) {
    violations.push(`${file}: MOI_APP_PRIVATE_KEY must use environment moi-trusted-auth`);
  }
}

function main() {
  const violations = [];
  for (const file of fs.readdirSync(WORKFLOWS)) {
    if (!file.endsWith('.yml') && !file.endsWith('.yaml')) continue;
    const text = fs.readFileSync(path.join(WORKFLOWS, file), 'utf8');
    assertsTrustedTriggersOnly(file, text, violations);
    const isPrWorkflow = text.includes('pull_request:') || text.includes('pull_request ');
    if (!isPrWorkflow) continue;
    if (TRUSTED_ONLY_WORKFLOWS.has(file) && !text.includes('secrets.MOI_APP_PRIVATE_KEY')) {
      continue;
    }
    for (const needle of FORBIDDEN_IN_PR) {
      if (text.includes(needle)) {
        violations.push(`${file}: forbidden ${needle} in pull_request workflow`);
      }
    }
  }
  if (violations.length) {
    throw new Error(`workflow-credential-audit FAIL:\n${violations.join('\n')}`);
  }
  console.log('workflow-credential-audit: OK');
}

main();