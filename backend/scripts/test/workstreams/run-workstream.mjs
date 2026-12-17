#!/usr/bin/env node
/**
 * Decentralized workstream test runner — explicit suite IDs, fail-closed, no eval.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WORKSTREAMS_DIR = path.dirname(fileURLToPath(import.meta.url));

export function resolveBackendRoot(workstreamsDir = WORKSTREAMS_DIR) {
  return path.resolve(workstreamsDir, '../../..');
}

export function resolveRepoRoot(workstreamsDir = WORKSTREAMS_DIR) {
  return path.resolve(resolveBackendRoot(workstreamsDir), '..');
}

const BACKEND_ROOT = resolveBackendRoot();
const REPO_ROOT = resolveRepoRoot();

const ID_RE = /^[a-z][a-z0-9-]{0,62}$/;

const NODE_TEST_ALLOW_PREFIXES = [
  'architecture/scripts/mce/',
  'backend/scripts/test/workstreams/',
];

const REGISTRY_PATH = path.join(WORKSTREAMS_DIR, 'registry.json');

function fail(msg, code = 1) {
  console.error(`[test:workstream] ${msg}`);
  process.exit(code);
}

function loadJson(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (err) {
    fail(`invalid JSON ${p}: ${err.message}`);
  }
}

function assertSafeRepoRelative(relPath) {
  if (!relPath || relPath.includes('..') || path.isAbsolute(relPath)) {
    fail(`path traversal rejected: ${relPath}`);
  }
  const normalized = relPath.replace(/\\/g, '/');
  if (normalized.startsWith('/')) {
    fail(`absolute path rejected: ${relPath}`);
  }
  const abs = path.resolve(REPO_ROOT, normalized);
  if (!abs.startsWith(REPO_ROOT + path.sep) && abs !== REPO_ROOT) {
    fail(`path escapes repo: ${relPath}`);
  }
  return normalized;
}

function loadRegistry() {
  const reg = loadJson(REGISTRY_PATH);
  if (reg.schema !== 'synqdrive.test.workstream.registry.v1' || !reg.entries) {
    fail('registry schema invalid');
  }
  return reg;
}

function resolveDefinition(workstreamId) {
  if (!ID_RE.test(workstreamId)) {
    fail(`invalid workstream id: ${workstreamId}`);
  }
  const reg = loadRegistry();
  const relDef = reg.entries[workstreamId];
  if (!relDef) {
    fail(`unauthorized or unknown workstream: ${workstreamId}`);
  }
  const defPath = path.join(WORKSTREAMS_DIR, assertSafeRepoRelative(relDef));
  if (!fs.existsSync(defPath)) {
    fail(`missing definition: ${relDef}`);
  }
  const def = loadJson(defPath);
  if (def.schema !== 'synqdrive.test.workstream.definition.v1') {
    fail(`definition schema invalid for ${workstreamId}`);
  }
  if (def.workstreamId !== workstreamId) {
    fail(`workstreamId mismatch in ${relDef}`);
  }
  if (!Array.isArray(def.suites) || !def.suites.length) {
    fail(`no suites in ${relDef}`);
  }
  return def;
}

function findSuite(def, suiteId) {
  if (!ID_RE.test(suiteId)) {
    fail(`invalid suite id: ${suiteId}`);
  }
  const suite = def.suites.find((s) => s.suiteId === suiteId);
  if (!suite) {
    fail(`unknown suite ${suiteId} for workstream ${def.workstreamId}`);
  }
  return suite;
}

function runNodeTest(relPath) {
  const normalized = assertSafeRepoRelative(relPath);
  const allowed = NODE_TEST_ALLOW_PREFIXES.some((p) => normalized.startsWith(p));
  if (!allowed) {
    fail(`nodeTest path not allowlisted: ${normalized}`);
  }
  const abs = path.join(REPO_ROOT, normalized);
  if (!fs.existsSync(abs)) {
    fail(`missing test file: ${normalized}`);
  }
  const r = spawnSync(process.execPath, ['--test', abs], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
    env: process.env,
  });
  if (r.status !== 0) {
    process.exit(r.status ?? 1);
  }
}

function runNpmScript(scriptName) {
  if (!/^[a-z0-9][a-z0-9:@._-]*$/i.test(scriptName)) {
    fail(`invalid npm script name: ${scriptName}`);
  }
  const pkg = loadJson(path.join(BACKEND_ROOT, 'package.json'));
  if (!pkg.scripts?.[scriptName]) {
    fail(`npm script not defined: ${scriptName}`);
  }
  const r = spawnSync('npm', ['run', scriptName], {
    cwd: BACKEND_ROOT,
    stdio: 'inherit',
    env: process.env,
  });
  if (r.status !== 0) {
    process.exit(r.status ?? 1);
  }
}

function runSuite(suite) {
  if (!ID_RE.test(suite.suiteId)) {
    fail(`invalid suiteId in definition: ${suite.suiteId}`);
  }
  switch (suite.runner) {
    case 'nodeTest':
      runNodeTest(suite.path);
      break;
    case 'npmScript':
      runNpmScript(suite.npmScript);
      break;
    default:
      fail(`unsupported runner: ${suite.runner}`);
  }
}

function listWorkstreams() {
  const reg = loadRegistry();
  for (const id of Object.keys(reg.entries).sort()) {
    const def = resolveDefinition(id);
    const suites = def.suites.map((s) => s.suiteId).join(', ');
    console.log(`${id}: ${suites}`);
  }
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--list')) {
    listWorkstreams();
    return;
  }
  const wsIdx = args.indexOf('--workstream');
  const suiteIdx = args.indexOf('--suite');
  const workstreamId = wsIdx >= 0 ? args[wsIdx + 1] : '';
  const suiteId = suiteIdx >= 0 ? args[suiteIdx + 1] : '';

  if (!workstreamId) {
    fail('usage: run-workstream.mjs --workstream <id> [--suite <id>] | --list');
  }

  const def = resolveDefinition(workstreamId);
  if (suiteId) {
    runSuite(findSuite(def, suiteId));
    return;
  }
  for (const suite of def.suites) {
    console.log(`[test:workstream] ${workstreamId} :: ${suite.suiteId}`);
    runSuite(suite);
  }
}

const isCli =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isCli) {
  main();
}