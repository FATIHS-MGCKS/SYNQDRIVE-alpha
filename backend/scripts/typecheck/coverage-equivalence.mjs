#!/usr/bin/env node
/**
 * Proves bounded partitions include the same relevant .ts sources as root tsconfig.json (F02).
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';
import { resolveTsconfigFiles } from './compiler-inventory.mjs';
import { loadPartitionInventory } from './partition-build-order.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');

/** Partition-only overrides (not typechecking semantics). */
const ALLOWED_PARTITION_ONLY_DIFF_KEYS = new Set([
  'noEmit',
  'outDir',
  'composite',
  'declaration',
  'emitDeclarationOnly',
  'rootDir',
  'tsBuildInfoFile',
  'incremental',
  'configFilePath',
  'pathsBasePath',
]);

const EFFECTIVE_PARITY_KEYS = [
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
  'module',
  'target',
  'moduleResolution',
  'allowSyntheticDefaultImports',
  'experimentalDecorators',
  'emitDecoratorMetadata',
  'esModuleInterop',
  'resolveJsonModule',
  'removeComments',
  'sourceMap',
  'baseUrl',
];

function normalizeFile(p) {
  return path.normalize(path.resolve(p));
}

function parseEffectiveOptions(tsconfigPath) {
  const abs = path.resolve(tsconfigPath);
  const readResult = ts.readConfigFile(abs, ts.sys.readFile);
  const host = ts.createCompilerHost({});
  const parsed = ts.parseJsonConfigFileContent(readResult.config, host, path.dirname(abs));
  return parsed.options;
}

function pickParityOptions(opts) {
  const pick = {};
  for (const k of EFFECTIVE_PARITY_KEYS) {
    if (opts[k] !== undefined) pick[k] = opts[k];
  }
  if (opts.paths) {
    pick.paths = JSON.stringify(opts.paths);
  }
  return pick;
}

function boundedUnionRootFiles() {
  const inventory = loadPartitionInventory();
  const files = new Set();
  for (const part of inventory.partitions) {
    const cfg = path.join(backendRoot, part.configPath);
    for (const f of resolveTsconfigFiles(cfg)) {
      if (f.endsWith('.ts') || f.endsWith('.tsx')) files.add(normalizeFile(f));
    }
  }
  return [...files].sort();
}

export function verifyCompilerOptionParity() {
  const baselinePath = path.join(backendRoot, 'tsconfig.json');
  const baselinePick = pickParityOptions(parseEffectiveOptions(baselinePath));
  const baselineJson = JSON.stringify(baselinePick);

  const inventory = loadPartitionInventory();
  const perPartition = {};
  const diffs = [];

  for (const part of inventory.partitions) {
    const cfg = path.join(backendRoot, part.configPath);
    const full = parseEffectiveOptions(cfg);
    const pick = pickParityOptions(full);
    const pickJson = JSON.stringify(pick);
    const onlyOnPartition = {};
    for (const k of Object.keys(full)) {
      if (ALLOWED_PARTITION_ONLY_DIFF_KEYS.has(k)) onlyOnPartition[k] = full[k];
    }
    perPartition[part.id] = {
      parityMatch: pickJson === baselineJson,
      effectiveParity: pick,
      allowedPartitionOverrides: onlyOnPartition,
    };
    if (pickJson !== baselineJson) {
      diffs.push({ partition: part.id, baseline: baselinePick, partitionParity: pick });
    }
  }

  return {
    baselineParity: baselinePick,
    allowedPartitionOnlyKeys: [...ALLOWED_PARTITION_ONLY_DIFF_KEYS].sort(),
    perPartition,
    allPartitionsMatch: diffs.length === 0,
    diffs,
    justification:
      'Partitions may set noEmit/outDir/composite for bounded runs only; all EFFECTIVE_PARITY_KEYS match root tsconfig.json effective options.',
  };
}

export function verifyCoverageEquivalence() {
  const baselineTsconfig = path.join(backendRoot, 'tsconfig.json');
  const baselineFiles = resolveTsconfigFiles(baselineTsconfig).map(normalizeFile);
  const baselineSet = new Set(baselineFiles);
  const boundedFiles = boundedUnionRootFiles();
  const boundedSet = new Set(boundedFiles);

  const missingFromBounded = baselineFiles.filter((f) => !boundedSet.has(f));
  const extraInBounded = boundedFiles.filter((f) => !baselineSet.has(f));

  const parity = verifyCompilerOptionParity();

  return {
    ok: missingFromBounded.length === 0 && parity.allPartitionsMatch,
    baselineFileCount: baselineFiles.length,
    boundedFileCount: boundedFiles.length,
    strictnessMatch: parity.allPartitionsMatch,
    compilerOptionParity: parity,
    gaps: {
      missingFromBounded,
      extraInBounded,
    },
  };
}