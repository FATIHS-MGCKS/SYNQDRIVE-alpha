/**
 * OD-CI-01 coverage equivalence and negative type-error detection (MEM01–MEM07).
 */
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

const REPO_ROOT = path.resolve(__dirname, '../../../../');
const backendRoot = path.join(REPO_ROOT, 'backend');
const typecheckDir = path.join(backendRoot, 'scripts', 'typecheck');

function runNode(script: string, args: string[] = []): string {
  return execFileSync(process.execPath, [path.join(typecheckDir, script), ...args], {
    cwd: backendRoot,
    encoding: 'utf8',
    env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=6144' },
    maxBuffer: 64 * 1024 * 1024,
  });
}

function runNodeExpectFail(script: string, args: string[], diagnostic: RegExp) {
  try {
    const out = runNode(script, args);
    throw new Error(`expected bounded typecheck failure but succeeded: ${out}`);
  } catch (err: unknown) {
    const e = err as { status?: number; stdout?: string; stderr?: string; message?: string };
    const blob = `${e.stdout ?? ''}${e.stderr ?? ''}${e.message ?? ''}`;
    expect(e.status).toBeDefined();
    expect(e.status).not.toBe(0);
    expect(blob).toMatch(diagnostic);
  }
}

function resolveBaselineFileCount(): number {
  const invPath = path.join(backendRoot, 'typecheck', 'baseline-compiler-inventory.json');
  return JSON.parse(fs.readFileSync(invPath, 'utf8')).fileCount as number;
}

describe('master-dashboard P2B.5 bounded typecheck (OD-CI-01)', () => {
  beforeAll(() => {
    runNode('generate-bounded-typecheck-config.mjs');
    execFileSync('npx', ['prisma', 'generate'], { cwd: backendRoot, stdio: 'pipe' });
  });

  it('MEM01 — baseline compiler inventory captured', () => {
    const out = runNode('bounded-typecheck.mjs', ['--inventory-baseline']);
    expect(out).toMatch(/BASELINE_INVENTORY_OK/);
    const invPath = path.join(backendRoot, 'typecheck', 'baseline-compiler-inventory.json');
    expect(fs.existsSync(invPath)).toBe(true);
    const inv = JSON.parse(fs.readFileSync(invPath, 'utf8'));
    expect(inv.fileCount).toBeGreaterThan(8000);
    expect(inv.fileCount).toBe(resolveBaselineFileCount());
  });

  it('MEM02–MEM03 — root inventory coverage and per-partition compiler option parity', () => {
    const out = runNode('bounded-typecheck.mjs', ['--verify-coverage']);
    expect(out).toMatch(/COVERAGE_EQUIVALENCE_OK/);
    const reportPath = path.join(backendRoot, 'typecheck', 'coverage-equivalence-report.json');
    const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    expect(report.ok).toBe(true);
    expect(report.gaps.missingFromBounded).toEqual([]);
    expect(report.compilerOptionParity.allPartitionsMatch).toBe(true);
    const inventory = JSON.parse(
      fs.readFileSync(path.join(backendRoot, 'typecheck', 'generated', 'partition-inventory.json'), 'utf8'),
    );
    for (const part of inventory.partitions) {
      expect(report.compilerOptionParity.perPartition[part.id].parityMatch).toBe(true);
    }
  });

  it('MEM04 — bounded platform partition reports TS2322 for injected production source error', () => {
    const abs = path.join(backendRoot, 'src', 'synq', 'master-dashboard', '__bounded_typecheck_mem04__.ts');
    const prior = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
    fs.writeFileSync(abs, 'export const mem04BoundedTypecheck: number = "not-a-number";\n');
    try {
      runNodeExpectFail(
        'bounded-typecheck.mjs',
        ['--partition', 'platform'],
        /__bounded_typecheck_mem04__\.ts.*error TS2322.*not assignable to type 'number'/,
      );
    } finally {
      if (prior == null) fs.unlinkSync(abs);
      else fs.writeFileSync(abs, prior);
    }
  });

  it('MEM05 — bounded platform partition detects test-root type errors', () => {
    const fixture = path.join(backendRoot, 'test', '__bounded_typecheck_mem05__.ts');
    const prior = fs.existsSync(fixture) ? fs.readFileSync(fixture, 'utf8') : null;
    fs.writeFileSync(fixture, 'export const mem05BoundedTest: boolean = 42;\n');
    try {
      runNodeExpectFail(
        'bounded-typecheck.mjs',
        ['--partition', 'platform'],
        /__bounded_typecheck_mem05__\.ts.*error TS2322.*not assignable to type 'boolean'/,
      );
    } finally {
      if (prior == null) fs.unlinkSync(fixture);
      else fs.writeFileSync(fixture, prior);
    }
  });

  it('MEM06 — bounded module shard detects cross-module type error via path imports', () => {
    const abs = path.join(backendRoot, 'src', 'modules', 'account', '__bounded_typecheck_mem06__.ts');
    const prior = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
    fs.writeFileSync(
      abs,
      `import type { RegistrationState } from '@modules/vehicles/vehicles-operational.types';\nexport const mem06CrossModule: RegistrationState = 42;\n`,
    );
    try {
      runNodeExpectFail(
        'bounded-typecheck.mjs',
        ['--partition', 'modules-shard-1'],
        /__bounded_typecheck_mem06__\.ts.*error TS2322.*not assignable to type 'RegistrationState'/,
      );
    } finally {
      if (prior == null) fs.unlinkSync(abs);
      else fs.writeFileSync(abs, prior);
    }
  });

  it('MEM07 — bounded platform partition validates Prisma generated types', () => {
    const abs = path.join(backendRoot, 'prisma', '__bounded_typecheck_mem07__.ts');
    const prior = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
    fs.writeFileSync(abs, `import { Prisma } from '@prisma/client';\nexport const mem07Prisma: Prisma.UserWhereInput = 42;\n`);
    try {
      runNodeExpectFail(
        'bounded-typecheck.mjs',
        ['--partition', 'platform'],
        /__bounded_typecheck_mem07__\.ts.*error TS(2322|2559).*UserWhereInput/,
      );
    } finally {
      if (prior == null) fs.unlinkSync(abs);
      else fs.writeFileSync(abs, prior);
    }
  });
});