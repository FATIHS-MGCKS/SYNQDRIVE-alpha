#!/usr/bin/env node
/**
 * Root include inventory vs tsc --listFiles resolved dependency graph (F04).
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveTsconfigFiles } from './compiler-inventory.mjs';
import { loadPartitionInventory } from './partition-build-order.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');
const tscBin = path.join(backendRoot, 'node_modules', 'typescript', 'bin', 'tsc');

function listFilesForTsconfig(relCfg) {
  const run = spawnSync(process.execPath, [tscBin, '--listFiles', '--pretty', 'false', '-p', relCfg], {
    cwd: backendRoot,
    encoding: 'utf8',
    env: { ...process.env, NODE_OPTIONS: process.env.OD_CI_TYPECHECK_NODE_OPTIONS ?? '--max-old-space-size=6144' },
    maxBuffer: 128 * 1024 * 1024,
  });
  if (run.status !== 0) {
    return {
      ok: false,
      exitCode: run.status,
      signal: run.signal,
      stderrTail: run.stderr?.slice(-800) ?? '',
      files: [],
    };
  }
  const files = run.stdout
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.endsWith('.ts') || l.endsWith('.tsx'))
    .map((f) => path.normalize(f));
  return { ok: true, files: [...new Set(files)].sort() };
}

export function buildResolvedGraphReport() {
  const rootInclude = resolveTsconfigFiles(path.join(backendRoot, 'tsconfig.json'));
  const baselineResolved = listFilesForTsconfig('tsconfig.json');

  const inventory = loadPartitionInventory();
  const perPartition = {};
  const union = new Set();
  for (const part of inventory.partitions) {
    const relCfg = path.join('typecheck', 'generated', part.id, 'tsconfig.json');
    const listed = listFilesForTsconfig(relCfg);
    perPartition[part.id] = {
      rootIncludeCount: resolveTsconfigFiles(path.join(backendRoot, relCfg)).length,
      resolvedFileCount: listed.ok ? listed.files.length : null,
      listFilesOk: listed.ok,
      listFilesExitCode: listed.ok ? 0 : listed.exitCode,
    };
    if (listed.ok) for (const f of listed.files) union.add(f);
  }

  return {
    schemaVersion: 1,
    at: new Date().toISOString(),
    rootIncludeInventory: {
      baselineTsconfig: 'tsconfig.json',
      fileCount: rootInclude.length,
    },
    resolvedCompilerGraph: {
      baselineMonolithic: {
        listFilesOk: baselineResolved.ok,
        fileCount: baselineResolved.ok ? baselineResolved.files.length : null,
        exitCode: baselineResolved.ok ? 0 : baselineResolved.exitCode,
        signal: baselineResolved.ok ? null : baselineResolved.signal,
        stderrTail: baselineResolved.ok ? null : baselineResolved.stderrTail,
      },
      boundedUnion: {
        fileCount: union.size,
      },
      perPartition,
    },
    notes: [
      'rootIncludeInventory counts tsconfig include globs only (no transitive imports).',
      'resolvedCompilerGraph counts TypeScript program files via tsc --listFiles (includes path-resolved dependencies).',
    ],
  };
}

function cli() {
  const out = buildResolvedGraphReport();
  const outPath = path.join(backendRoot, 'typecheck', 'resolved-graph-inventory.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(out, null, 2)}\n`);
  console.log(
    'RESOLVED_GRAPH_OK',
    `root=${out.rootIncludeInventory.fileCount}`,
    `baselineListFiles=${out.resolvedCompilerGraph.baselineMonolithic.listFilesOk}`,
    `boundedUnionResolved=${out.resolvedCompilerGraph.boundedUnion.fileCount}`,
  );
}

if (process.argv[1]?.endsWith('resolved-graph-inventory.mjs')) cli();