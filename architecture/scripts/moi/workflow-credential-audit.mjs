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

const RETIRED_PREFIX = '(RETIRED)';

function main() {
  const violations = [];
  for (const file of fs.readdirSync(WORKFLOWS)) {
    if (!file.endsWith('.yml') && !file.endsWith('.yaml')) continue;
    const text = fs.readFileSync(path.join(WORKFLOWS, file), 'utf8');
    if (text.includes('RETIRED') || text.includes('retired-block')) {
      if (text.includes('secrets.MOI_APP_PRIVATE_KEY')) {
        violations.push(`${file}: retired workflow must not reference MOI_APP_PRIVATE_KEY`);
      }
      continue;
    }
    const isPrWorkflow = text.includes('pull_request:') || text.includes('pull_request ');
    if (!isPrWorkflow) continue;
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