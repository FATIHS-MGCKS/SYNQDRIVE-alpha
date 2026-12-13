#!/usr/bin/env node
/**
 * Fail closed unless job runs on refs/heads/main with trusted workflow triggers.
 */
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './intent-constants.mjs';

const WORKFLOW = path.join(REPO_ROOT, '.github/workflows/moi-app-auth-validate.yml');

function main() {
  const ref = process.env.GITHUB_REF || '';
  if (ref !== 'refs/heads/main') {
    throw new Error(`trusted auth workflow requires refs/heads/main got ${ref || 'unset'}`);
  }

  const text = fs.readFileSync(WORKFLOW, 'utf8');
  if (text.includes('pull_request:') || text.includes('pull_request_target:')) {
    throw new Error('moi-app-auth-validate must not declare pull_request triggers');
  }
  if (!text.includes('environment: moi-trusted-auth')) {
    throw new Error('moi-app-auth-validate must use environment moi-trusted-auth');
  }
  if (!text.includes("github.ref == 'refs/heads/main'")) {
    throw new Error('moi-app-auth-validate must guard job with github.ref == refs/heads/main');
  }
  console.log('moi-auth-workflow-provenance: OK ref=refs/heads/main');
}

main();