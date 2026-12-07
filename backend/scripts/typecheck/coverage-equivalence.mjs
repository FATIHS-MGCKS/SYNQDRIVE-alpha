#!/usr/bin/env node
/**
 * Proves bounded partitions include the same relevant .ts sources as root tsconfig.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';
import { compilerOptionsFingerprint, resolveTsconfigFiles } from './compiler-inventory.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');

function normalizeFile(p) {
  return path.normalize(path.resolve(p));
}

function boundedUnionFiles() {
  const inventoryPath = path.join(backendRoot, 'typecheck', 'generated', 'partition-inventory.json');
  if (!fs.existsSync(inventoryPath)) {
    throw new Error('run generate-bounded-typecheck-config.mjs first');
  }
  const inventory = JSON.parse(fs.readFileSync(inventoryPath, 'utf8'));
  const files = new Set();

  for (const part of inventory.partitions) {
    const cfg = path.join(backendRoot, part.configPath);
    for (const f of resolveTsconfigFiles(cfg)) {
      if (f.endsWith('.ts') || f.endsWith('.tsx')) files.add(normalizeFile(f));
    }
  }

  return [...files].sort();
}

const STRICTNESS_KEYS = [
  'strict',
  'strictNullChecks',
  'noImplicitAny',
  'strictBindCallApply',
  'strictFunctionTypes',
  'strictPropertyInitialization',
  'noImplicitThis',
  'useUnknownInCatchVariables',
  'alwaysStrict',
  'skipLibCheck',
  'forceConsistentCasingInFileNames',
  'noFallthroughCasesInSwitch',
];

function strictnessFingerprint(tsconfigPath) {
  const abs = path.resolve(tsconfigPath);
  const readResult = ts.readConfigFile(abs, ts.sys.readFile);
  const host = ts.createCompilerHost({});
  const parsed = ts.parseJsonConfigFileContent(readResult.config, host, path.dirname(abs));
  const opts = parsed.options;
  const pick = {};
  for (const k of STRICTNESS_KEYS) {
    if (opts[k] !== undefined) pick[k] = opts[k];
  }
  return JSON.stringify(pick);
}

export function verifyCoverageEquivalence() {
  const baselineTsconfig = path.join(backendRoot, 'tsconfig.json');
  const baselineFiles = resolveTsconfigFiles(baselineTsconfig).map(normalizeFile);
  const baselineSet = new Set(baselineFiles);
  const boundedFiles = boundedUnionFiles();
  const boundedSet = new Set(boundedFiles);

  const missingFromBounded = baselineFiles.filter((f) => !boundedSet.has(f));
  const extraInBounded = boundedFiles.filter((f) => !baselineSet.has(f));

  const baselineStrict = strictnessFingerprint(baselineTsconfig);
  const partitionSample = path.join(backendRoot, 'typecheck', 'generated', 'platform', 'tsconfig.json');
  const boundedStrict = fs.existsSync(partitionSample) ? strictnessFingerprint(partitionSample) : null;

  const strictnessMatch = boundedStrict === baselineStrict;

  return {
    ok: missingFromBounded.length === 0 && strictnessMatch,
    baselineFileCount: baselineFiles.length,
    boundedFileCount: boundedFiles.length,
    strictnessMatch,
    strictnessFingerprint: { baseline: baselineStrict, boundedPartitionPlatform: boundedStrict },
    gaps: {
      missingFromBounded,
      extraInBounded,
    },
  };
}