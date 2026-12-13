#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './intent-constants.mjs';

const WORKFLOW = path.join(REPO_ROOT, '.github/workflows/moi-app-auth-validate.yml');

function main() {
  const text = fs.readFileSync(WORKFLOW, 'utf8');
  const errors = [];
  if (text.includes('pull_request:')) errors.push('must not use pull_request');
  if (!text.includes('branches:\n      - main') && !text.includes('branches: [main]')) {
    errors.push('push must be limited to main');
  }
  if (!text.includes('environment: moi-trusted-auth')) {
    errors.push('job must reference environment moi-trusted-auth');
  }
  if (!text.includes('ref: refs/heads/main') && !text.includes("ref: 'refs/heads/main'")) {
    errors.push('checkout must pin refs/heads/main');
  }
  if (errors.length) {
    throw new Error(`moi-auth-workflow-validate FAIL:\n${errors.map((e) => `- ${e}`).join('\n')}`);
  }
  console.log('moi-auth-workflow-validate: OK');
}

main();