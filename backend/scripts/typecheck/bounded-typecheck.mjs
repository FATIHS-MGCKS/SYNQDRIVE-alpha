#!/usr/bin/env node
/**
 * OD-CI-01 bounded backend TypeScript typecheck (project references, per-unit RSS ceiling).
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compilerOptionsFingerprint, resolveTsconfigFiles } from './compiler-inventory.mjs';
import { verifyCoverageEquivalence } from './coverage-equivalence.mjs';
import { partitionBuildOrder } from './partition-build-order.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');
const solutionPath = path.join(backendRoot, 'typecheck', 'tsconfig.typecheck.solution.json');
const generateScript = path.join(__dirname, 'generate-bounded-typecheck-config.mjs');

/** OD-CI-03: do not increase heap — reuse existing 6G ceiling per process only. */
const TYPECHECK_NODE_OPTIONS = process.env.OD_CI_TYPECHECK_NODE_OPTIONS ?? '--max-old-space-size=6144';

function readProcRssKb(pid) {
  try {
    const stat = fs.readFileSync(`/proc/${pid}/status`, 'utf8');
    const m = stat.match(/^VmRSS:\s+(\d+)/m);
    return m ? Number(m[1]) : 0;
  } catch {
    return 0;
  }
}

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const started = Date.now();
    let peakRssKb = 0;
    const child = spawn(cmd, args, {
      cwd: opts.cwd ?? backendRoot,
      env: { ...process.env, NODE_OPTIONS: TYPECHECK_NODE_OPTIONS, ...opts.env },
      stdio: opts.stdio ?? 'inherit',
    });
    const interval = setInterval(() => {
      if (child.pid) peakRssKb = Math.max(peakRssKb, readProcRssKb(child.pid));
    }, 250);
    child.on('error', reject);
    child.on('close', (code) => {
      clearInterval(interval);
      resolve({ code: code ?? 1, wallMs: Date.now() - started, peakRssKb });
    });
  });
}

async function ensureGenerated() {
  await run(process.execPath, [generateScript], { stdio: 'pipe' });
  if (!fs.existsSync(solutionPath)) {
    throw new Error(`missing solution tsconfig after codegen: ${solutionPath}`);
  }
}

async function runMonolithicBaseline() {
  const tsconfig = path.join(backendRoot, 'tsconfig.json');
  return run('npx', ['tsc', '--noEmit', '-p', tsconfig], { cwd: backendRoot });
}

async function runBounded() {
  await ensureGenerated();
  const clean = process.argv.includes('--clean');
  const order = partitionBuildOrder();
  let totalWall = 0;
  let peakRssKb = 0;
  let lastCode = 0;

  if (clean) {
    const outRoot = path.join(backendRoot, '.typecheck-out');
    if (fs.existsSync(outRoot)) fs.rmSync(outRoot, { recursive: true, force: true });
  }

  for (const partitionId of order) {
    const relCfg = path.join('typecheck', 'generated', partitionId, 'tsconfig.json');
    const args = ['tsc', '--noEmit', '-p', relCfg, '--pretty', 'false'];
    const result = await run('npx', args, { cwd: backendRoot, stdio: 'inherit' });
    totalWall += result.wallMs;
    peakRssKb = Math.max(peakRssKb, result.peakRssKb);
    lastCode = result.code;
    if (result.code !== 0) {
      return { code: result.code, wallMs: totalWall, peakRssKb, failedPartition: partitionId };
    }
  }

  return { code: lastCode, wallMs: totalWall, peakRssKb, partitions: order.length };
}

function writeMetrics(label, result, extra = {}) {
  const metricsPath = path.join(backendRoot, 'typecheck', 'bounded-typecheck-metrics.json');
  let prior = {};
  if (fs.existsSync(metricsPath)) prior = JSON.parse(fs.readFileSync(metricsPath, 'utf8'));
  prior[label] = {
    at: new Date().toISOString(),
    exitCode: result.code,
    wallMs: result.wallMs,
    peakRssMb: Math.round((result.peakRssKb / 1024) * 10) / 10,
    ...extra,
  };
  fs.mkdirSync(path.dirname(metricsPath), { recursive: true });
  fs.writeFileSync(metricsPath, `${JSON.stringify(prior, null, 2)}\n`);
  return prior;
}

async function main() {
  const mode = process.argv.find((a) => a.startsWith('--')) ?? '--ci';

  if (mode === '--generate-only') {
    await ensureGenerated();
    return;
  }

  if (mode === '--verify-coverage') {
    await ensureGenerated();
    const report = verifyCoverageEquivalence();
    const outPath = path.join(backendRoot, 'typecheck', 'coverage-equivalence-report.json');
    fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`);
    if (!report.ok) {
      console.error('COVERAGE_EQUIVALENCE_FAIL', JSON.stringify(report.gaps));
      process.exit(1);
    }
    console.log('COVERAGE_EQUIVALENCE_OK', report.baselineFileCount, report.boundedFileCount);
    return;
  }

  if (mode === '--measure-baseline') {
    console.log('MEASURE_BASELINE_MONOLITHIC (may OOM on large hosts)');
    const result = await runMonolithicBaseline();
    writeMetrics('baselineMonolithic', result, {
      compilerOptionsFingerprint: compilerOptionsFingerprint(path.join(backendRoot, 'tsconfig.json')),
    });
    process.exit(result.code);
  }

  if (mode === '--measure-bounded') {
    console.log('MEASURE_BOUNDED_SOLUTION');
    const result = await runBounded();
    writeMetrics('optimizedBounded', result, {
      solution: path.relative(backendRoot, solutionPath),
    });
    process.exit(result.code);
  }

  if (mode === '--inventory-baseline') {
    const files = resolveTsconfigFiles(path.join(backendRoot, 'tsconfig.json'));
    await ensureGenerated();
    const out = path.join(backendRoot, 'typecheck', 'baseline-compiler-inventory.json');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(
      out,
      `${JSON.stringify(
        {
          tsconfig: 'tsconfig.json',
          fileCount: files.length,
          compilerOptionsFingerprint: compilerOptionsFingerprint(path.join(backendRoot, 'tsconfig.json')),
          files,
        },
        null,
        2,
      )}\n`,
    );
    console.log('BASELINE_INVENTORY_OK', files.length);
    return;
  }

  // Default CI path
  await ensureGenerated();
  const cov = verifyCoverageEquivalence();
  if (!cov.ok) {
    console.error('COVERAGE_EQUIVALENCE_FAIL', cov.gaps);
    process.exit(1);
  }
  const result = await runBounded();
  writeMetrics('ciBounded', result, { coverage: { ok: cov.ok, baselineFileCount: cov.baselineFileCount, boundedFileCount: cov.boundedFileCount } });
  if (result.code !== 0) process.exit(result.code);
  console.log('BOUNDED_TYPECHECK_OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});