#!/usr/bin/env node
/**
 * CI: retired MOI workflows must not request write perms or secrets.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const WORKFLOWS = path.join(REPO_ROOT, '.github/workflows');

const RETIRED_WORKFLOWS = new Set([
  'moi-merge-integration.yml',
  'moi-merge-admission.yml',
  'moi-reconcile.yml',
  'moi-live-queue-certify.yml',
  'moi-integration-candidate-certify.yml',
  'moi-app-auth-validate.yml',
  'moi-merge-validate.yml',
]);

const FORBIDDEN_NEEDLES = [
  'contents: write',
  'secrets.MOI_APP_PRIVATE_KEY',
  'MOI_APP_PRIVATE_KEY',
  'moi-trusted-auth',
  'pull-requests: write',
];

function main() {
  const violations = [];
  for (const file of RETIRED_WORKFLOWS) {
    const p = path.join(WORKFLOWS, file);
    if (!fs.existsSync(p)) {
      violations.push(`${file}: missing (expected retired stub)`);
      continue;
    }
    const text = fs.readFileSync(p, 'utf8');
    if (!text.includes('RETIRED') && !text.includes('retired')) {
      violations.push(`${file}: must contain RETIRED marker in name or steps`);
    }
    for (const needle of FORBIDDEN_NEEDLES) {
      if (text.includes(needle)) {
        violations.push(`${file}: forbidden while retired: ${needle}`);
      }
    }
    if (text.includes('schedule:') && !text.includes('if: false')) {
      violations.push(`${file}: schedule trigger not allowed on retired workflow`);
    }
  }
  if (violations.length) {
    throw new Error(`verify-moi-runtime-retired FAIL:\n${violations.join('\n')}`);
  }
  console.log('verify-moi-runtime-retired: OK');
}

main();