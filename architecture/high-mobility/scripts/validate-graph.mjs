#!/usr/bin/env node
/**
 * Validate High Mobility knowledge graph YAML and mandatory authority files.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(__dirname, '../../..');
const require = createRequire(import.meta.url);
const yaml = require(path.join(repo, 'backend/node_modules/js-yaml'));

const authorityDir = path.join(repo, 'architecture/high-mobility');
const graphDir = path.join(authorityDir, 'graph');
const errors = [];

function fail(msg) {
  errors.push(msg);
}

const mandatoryFiles = [
  'README.md',
  'AUDIT_MANIFEST.md',
  'CURRENT_STATE.md',
  'AGENT_CONTRACT.md',
  'KNOWLEDGE_GRAPH.md',
  'decisions/DECISION_REGISTER.md',
  'evidence/EVIDENCE_INDEX.md',
  'evidence/PRODUCTION_BASELINE.md',
  'contradictions/KNOWLEDGE_GAPS.md',
  'contradictions/OPEN_CONTRADICTIONS.md',
  'plans/P0_FINDINGS.md',
];

for (const rel of mandatoryFiles) {
  if (!fs.existsSync(path.join(authorityDir, rel))) {
    fail(`Missing mandatory file: architecture/high-mobility/${rel}`);
  }
}

function loadYaml(name) {
  const p = path.join(graphDir, name);
  if (!fs.existsSync(p)) {
    fail(`Missing graph file: ${name}`);
    return null;
  }
  return yaml.load(fs.readFileSync(p, 'utf8'));
}

const nodesDoc = loadYaml('nodes.yaml');
const edgesDoc = loadYaml('edges.yaml');
const invariantsDoc = loadYaml('invariants.yaml');

const nodeIds = new Set();
if (nodesDoc?.nodes) {
  for (const n of nodesDoc.nodes) {
    if (!n.id) fail('Node missing id');
    if (nodeIds.has(n.id)) fail(`Duplicate node id: ${n.id}`);
    nodeIds.add(n.id);
  }
}

if (edgesDoc?.edges) {
  for (const e of edgesDoc.edges) {
    if (!nodeIds.has(e.from)) fail(`Edge from unknown node: ${e.from}`);
    if (!nodeIds.has(e.to)) fail(`Edge to unknown node: ${e.to}`);
  }
}

const findingsText = fs.readFileSync(path.join(authorityDir, 'plans/P0_FINDINGS.md'), 'utf8');
const findingIds = [...findingsText.matchAll(/HM-F-\d+/g)].map((m) => m[0]);
const uniqueFindings = new Set(findingIds);
if (uniqueFindings.size < 10) {
  fail(`Expected substantial HM-F register, found ${uniqueFindings.size} unique IDs`);
}

if (errors.length) {
  console.error('HM graph validation FAILED:');
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}
console.log('HM graph validation OK');
process.exit(0);