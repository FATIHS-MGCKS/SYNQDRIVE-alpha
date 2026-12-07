#!/usr/bin/env node
/**
 * OD-CI-01 bounded backend TypeScript typecheck.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compilerOptionsFingerprint, resolveTsconfigFiles } from './compiler-inventory.mjs';
import { verifyCoverageEquivalence } from './coverage-equivalence.mjs';
import { createTreeSampler } from './memory-proc-tree.mjs';
import { partitionBuildOrder, loadPartitionInventory } from './partition-build-order.mjs';
import { buildResolvedGraphReport } from './resolved-graph-inventory.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');
const generateScript = path.join(__dirname, 'generate-bounded-typecheck-config.mjs');
const tscBin = path.join(backendRoot, 'node_modules', 'typescript', 'bin', 'tsc');

/** OD-CI-03: do not increase heap — reuse existing 6G ceiling per process only. */
const TYPECHECK_NODE_OPTIONS = process.env.OD_CI_TYPECHECK_NODE_OPTIONS ?? '--max-old-space-size=6144';

function tscArgs(extra) {
  return [tscBin, ...extra];
}

function runMeasured(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    const child = spawn(cmd, args, {
      cwd: opts.cwd ?? backendRoot,
      env: { ...process.env, NODE_OPTIONS: TYPECHECK_NODE_OPTIONS, ...opts.env },
      stdio: opts.stdio ?? 'inherit',
    });
    const sampler = createTreeSampler(child.pid);
    const interval = setInterval(() => sampler.tick(), 200);
    child.on('error', reject);
    child.on('close', (code) => {
      clearInterval(interval);
      sampler.tick();
      const mem = sampler.snapshot();
      resolve({
        code: code ?? 1,
        wallMs: Date.now() - started,
        peakTreeRssKb: mem.peakTreeRssKb,
        peakTscRssKb: mem.peakTscRssKb,
        peakAnyProcessRssKb: mem.peakAnyProcessRssKb,
        peakRssKb: mem.peakTscRssKb || mem.peakAnyProcessRssKb,
      });
    });
  });
}

async function ensureGenerated() {
  await runMeasured(process.execPath, [generateScript], { stdio: 'pipe' });
}

async function runTscPartition(partitionId) {
  const relCfg = path.join('typecheck', 'generated', partitionId, 'tsconfig.json');
  return runMeasured(process.execPath, tscArgs(['--noEmit', '-p', relCfg, '--pretty', 'false']), { cwd: backendRoot });
}

async function runMonolithicBaseline() {
  return runMeasured(process.execPath, tscArgs(['--noEmit', '-p', 'tsconfig.json', '--pretty', 'false']), { cwd: backendRoot });
}

async function runBounded(options = {}) {
  await ensureGenerated();
  const order = options.partitionId ? [options.partitionId] : partitionBuildOrder();
  const partitionResults = [];
  let totalWall = 0;
  let peakTreeRssKb = 0;
  let peakTscRssKb = 0;

  for (const partitionId of order) {
    const result = await runTscPartition(partitionId);
    partitionResults.push({ partitionId, ...result });
    totalWall += result.wallMs;
    peakTreeRssKb = Math.max(peakTreeRssKb, result.peakTreeRssKb);
    peakTscRssKb = Math.max(peakTscRssKb, result.peakTscRssKb);
    if (result.code !== 0) {
      return {
        code: result.code,
        wallMs: totalWall,
        peakTreeRssKb,
        peakTscRssKb,
        peakRssKb: peakTscRssKb || peakTreeRssKb,
        failedPartition: partitionId,
        partitionResults,
      };
    }
  }

  return {
    code: 0,
    wallMs: totalWall,
    peakTreeRssKb,
    peakTscRssKb,
    peakRssKb: peakTscRssKb || peakTreeRssKb,
    partitions: order.length,
    partitionResults,
  };
}

function mb(kb) {
  return Math.round((kb / 1024) * 10) / 10;
}

function writeJson(relPath, data) {
  const outPath = path.join(backendRoot, relPath);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(data, null, 2)}\n`);
}

function writeMetrics(label, result, extra = {}) {
  const metricsPath = path.join(backendRoot, 'typecheck', 'bounded-typecheck-metrics.json');
  let prior = {};
  if (fs.existsSync(metricsPath)) prior = JSON.parse(fs.readFileSync(metricsPath, 'utf8'));
  prior[label] = {
    at: new Date().toISOString(),
    exitCode: result.code,
    wallMs: result.wallMs,
    peakTscRssMb: mb(result.peakTscRssKb),
    peakTreeRssMb: mb(result.peakTreeRssKb),
    peakRssMb: mb(result.peakRssKb),
    ...extra,
  };
  writeJson('typecheck/bounded-typecheck-metrics.json', prior);
  return prior;
}

async function sealEvidenceRuns(runs = 3) {
  await ensureGenerated();
  const sealRuns = [];
  for (let i = 1; i <= runs; i++) {
    const result = await runBounded();
    sealRuns.push({
      runIndex: i,
      exitCode: result.code,
      wallMs: result.wallMs,
      peakTscRssMb: mb(result.peakTscRssKb),
      peakTreeRssMb: mb(result.peakTreeRssKb),
      partitions: result.partitionResults?.map((p) => ({
        partitionId: p.partitionId,
        wallMs: p.wallMs,
        exitCode: p.code,
        peakTscRssMb: mb(p.peakTscRssKb),
        peakTreeRssMb: mb(p.peakTreeRssKb),
      })),
    });
    if (result.code !== 0) {
      writeJson('typecheck/evidence/bounded-typecheck-seal-runs.json', { runs: sealRuns, failedAt: i });
      process.exit(result.code);
    }
  }
  const payload = { at: new Date().toISOString(), runs: sealRuns };
  writeJson('typecheck/evidence/bounded-typecheck-seal-runs.json', payload);
  const artifact = path.join('/opt/cursor/artifacts', 'bounded-typecheck-seal-runs.json');
  fs.mkdirSync(path.dirname(artifact), { recursive: true });
  fs.writeFileSync(artifact, `${JSON.stringify(payload, null, 2)}\n`);
  console.log('BOUNDED_SEAL_EVIDENCE_OK', runs);
}

function partitionArg() {
  const idx = process.argv.indexOf('--partition');
  if (idx === -1) return null;
  return process.argv[idx + 1] ?? null;
}

function primaryMode() {
  const modes = [
    '--generate-only',
    '--verify-coverage',
    '--resolved-graph',
    '--measure-baseline',
    '--measure-bounded',
    '--seal-evidence',
    '--inventory-baseline',
    '--ci',
  ];
  for (const m of modes) {
    if (process.argv.includes(m)) return m;
  }
  return '--ci';
}

async function main() {
  const mode = primaryMode();
  const onlyPartition = partitionArg();

  if (mode === '--generate-only') {
    await ensureGenerated();
    return;
  }

  if (mode === '--verify-coverage') {
    await ensureGenerated();
    const report = verifyCoverageEquivalence();
    writeJson('typecheck/coverage-equivalence-report.json', report);
    if (!report.ok) {
      console.error('COVERAGE_EQUIVALENCE_FAIL', JSON.stringify(report.gaps));
      process.exit(1);
    }
    console.log('COVERAGE_EQUIVALENCE_OK', report.baselineFileCount, report.boundedFileCount);
    return;
  }

  if (mode === '--resolved-graph') {
    await ensureGenerated();
    const report = buildResolvedGraphReport();
    writeJson('typecheck/resolved-graph-inventory.json', report);
    const artifact = '/opt/cursor/artifacts/resolved-graph-inventory.json';
    fs.writeFileSync(artifact, `${JSON.stringify(report, null, 2)}\n`);
    console.log('RESOLVED_GRAPH_OK', report.rootIncludeInventory.fileCount, report.resolvedCompilerGraph.baselineMonolithic.fileCount);
    return;
  }

  if (mode === '--measure-baseline') {
    console.log('MEASURE_BASELINE_MONOLITHIC (may OOM on large hosts)');
    const result = await runMonolithicBaseline();
    const record = {
      source: result.code === 0 ? 'local_measure' : 'local_failed',
      ciOomReferenceMb: 6046,
      ciOomRun: '47711670339 attempt 1',
      ...result,
      peakTscRssMb: mb(result.peakTscRssKb),
      peakTreeRssMb: mb(result.peakTreeRssKb),
    };
    writeMetrics('baselineMonolithic', result, record);
    writeJson('typecheck/evidence/baseline-monolithic-measure.json', record);
    process.exit(result.code);
  }

  if (mode === '--measure-bounded') {
    const result = await runBounded();
    writeMetrics('optimizedBounded', result, { partitionResults: result.partitionResults });
    writeJson('typecheck/evidence/optimized-bounded-measure.json', {
      ...result,
      peakTscRssMb: mb(result.peakTscRssKb),
      peakTreeRssMb: mb(result.peakTreeRssKb),
    });
    process.exit(result.code);
  }

  if (mode === '--seal-evidence') {
    const runs = Number(process.env.BOUNDED_SEAL_RUNS ?? 3);
    await sealEvidenceRuns(runs);
    return;
  }

  if (mode === '--inventory-baseline') {
    const files = resolveTsconfigFiles(path.join(backendRoot, 'tsconfig.json'));
    await ensureGenerated();
    writeJson('typecheck/baseline-compiler-inventory.json', {
      tsconfig: 'tsconfig.json',
      fileCount: files.length,
      compilerOptionsFingerprint: compilerOptionsFingerprint(path.join(backendRoot, 'tsconfig.json')),
      files,
    });
    console.log('BASELINE_INVENTORY_OK', files.length);
    return;
  }

  if (onlyPartition && mode !== '--ci') {
    await ensureGenerated();
    const result = await runBounded({ partitionId: onlyPartition });
    if (result.code !== 0) process.exit(result.code);
    console.log('BOUNDED_PARTITION_OK', onlyPartition);
    return;
  }

  await ensureGenerated();
  const cov = verifyCoverageEquivalence();
  if (!cov.ok) {
    console.error('COVERAGE_EQUIVALENCE_FAIL', cov.gaps);
    process.exit(1);
  }
  const result = await runBounded();
  writeMetrics('ciBounded', result, {
    coverage: { ok: cov.ok, baselineFileCount: cov.baselineFileCount, boundedFileCount: cov.boundedFileCount },
    partitionResults: result.partitionResults,
  });
  if (result.code !== 0) process.exit(result.code);
  console.log('BOUNDED_TYPECHECK_OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});