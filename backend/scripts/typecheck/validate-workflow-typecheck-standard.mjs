#!/usr/bin/env node
/**
 * OD-CI-04: fail closed if migrated workflows/scripts still invoke monolithic backend tsc.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const inventory = JSON.parse(fs.readFileSync(path.join(__dirname, 'workflow-typecheck-inventory.json'), 'utf8'));

const MONOLITHIC_PATTERNS = [
  /NODE_OPTIONS=--max-old-space-size=\d+\s+npx tsc --noEmit -p tsconfig\.json/,
  /npx tsc --noEmit -p tsconfig\.json/,
];

function read(rel) {
  return fs.readFileSync(path.join(repoRoot, rel), 'utf8');
}

const violations = [];

for (const consumer of inventory.consumers) {
  if (consumer.classification !== 'MIGRATE') continue;
  const rel = consumer.path;
  if (!fs.existsSync(path.join(repoRoot, rel))) {
    violations.push(`${rel}: missing file`);
    continue;
  }
  const text = read(rel);
  if (!consumer.via) {
    for (const re of MONOLITHIC_PATTERNS) {
      if (re.test(text)) violations.push(`${rel}: matches monolithic pattern ${re}`);
    }
  }
  if (consumer.classification === 'MIGRATE' && rel.endsWith('.yml') && !consumer.via) {
    if (!text.includes('typecheck:bounded:ci') && !text.includes('bounded-typecheck.mjs')) {
      violations.push(`${rel}: migrated workflow missing bounded authority reference`);
    }
  }
  if (rel.endsWith('.sh') && consumer.id.includes('verify')) {
    if (!text.includes('run-bounded-backend-typecheck.sh') && text.includes('run_typecheck')) {
      violations.push(`${rel}: verify typecheck not bounded`);
    }
  }
}

const manifest = read('backend/scripts/test/master-dashboard-p2b5-gate-suite-manifest.json');
if (!manifest.includes('typecheck:bounded:ci')) {
  violations.push('master-dashboard-p2b5-gate-suite-manifest.json: GATE_TYPECHECK must use typecheck:bounded:ci');
}

if (violations.length) {
  console.error('WORKFLOW_TYPECHECK_STANDARD_FAIL');
  for (const v of violations) console.error(v);
  process.exit(1);
}
console.log('WORKFLOW_TYPECHECK_STANDARD_OK', inventory.consumers.length);