/**
 * OD-CI-01 coverage equivalence and negative type-error detection (MEM01–MEM07).
 */
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
const REPO_ROOT = path.resolve(__dirname, '../../../../');
const backendRoot = path.join(REPO_ROOT, 'backend');
const typecheckDir = path.join(backendRoot, 'scripts', 'typecheck');

function runNode(script: string, args: string[] = []) {
  return execFileSync(process.execPath, [path.join(typecheckDir, script), ...args], {
    cwd: backendRoot,
    encoding: 'utf8',
    env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=6144' },
    maxBuffer: 64 * 1024 * 1024,
  });
}

function resolveBaselineFileCount(): number {
  const invPath = path.join(backendRoot, 'typecheck', 'baseline-compiler-inventory.json');
  return JSON.parse(fs.readFileSync(invPath, 'utf8')).fileCount as number;
}

describe('master-dashboard P2B.5 bounded typecheck (OD-CI-01)', () => {
  beforeAll(() => {
    runNode('generate-bounded-typecheck-config.mjs');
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

  it('MEM02–MEM03 — coverage equivalence and strictness parity', () => {
    const out = runNode('bounded-typecheck.mjs', ['--verify-coverage']);
    expect(out).toMatch(/COVERAGE_EQUIVALENCE_OK/);
    const reportPath = path.join(backendRoot, 'typecheck', 'coverage-equivalence-report.json');
    const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
    expect(report.ok).toBe(true);
    expect(report.strictnessMatch).toBe(true);
    expect(report.gaps.missingFromBounded).toEqual([]);
  });

  it('MEM04 — production source type error detected in bounded graph', () => {
    const abs = path.join(backendRoot, 'src', 'synq', 'master-dashboard', '__bounded_typecheck_mem04__.ts');
    const prior = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
    fs.writeFileSync(abs, 'export const mem04BoundedTypecheck: number = "not-a-number";\n');
    try {
      expect(() => runNode('bounded-typecheck.mjs', ['--ci', '--clean'])).toThrow();
    } finally {
      if (prior == null) fs.unlinkSync(abs);
      else fs.writeFileSync(abs, prior);
    }
  });

  it('MEM05 — test source type error remains detectable via root tsconfig graph', () => {
    const fixture = path.join(backendRoot, 'test', '__bounded_typecheck_mem05__.ts');
    fs.mkdirSync(path.dirname(fixture), { recursive: true });
    const prior = fs.existsSync(fixture) ? fs.readFileSync(fixture, 'utf8') : null;
    fs.writeFileSync(fixture, 'export const mem05: boolean = 42;\n');
    try {
      const cfgPath = path.join(backendRoot, 'tsconfig.json');
      const res = execFileSync(
        'npx',
        ['tsc', '--noEmit', '-p', cfgPath, '--pretty', 'false'],
        { cwd: backendRoot, encoding: 'utf8', env: process.env },
      );
      fail(`expected type error, got: ${res}`);
    } catch (err: unknown) {
      const e = err as { status?: number; stderr?: string; stdout?: string };
      const blob = `${e.stderr ?? ''}${e.stdout ?? ''}`;
      expect(e.status).not.toBe(0);
      expect(blob).toMatch(/__bounded_typecheck_mem05__/);
    } finally {
      if (prior == null) fs.unlinkSync(fixture);
      else fs.writeFileSync(fixture, prior);
    }
  });

  it('MEM06 — cross-module coverage via platform + module shard build order', () => {
    const invPath = path.join(backendRoot, 'typecheck', 'generated', 'partition-inventory.json');
    const inv = JSON.parse(fs.readFileSync(invPath, 'utf8'));
    expect(inv.mode).toBe('sequential-noEmit-partitions');
    expect(inv.buildOrder[0]).toBe('platform');
    const shardParts = inv.partitions.filter((p: { id: string }) => p.id.startsWith('modules-shard-'));
    expect(shardParts.length).toBe(inv.moduleShardCount);
    const moduleGlobs = shardParts.flatMap((p: { includeGlobs: string[] }) => p.includeGlobs);
    expect(moduleGlobs.some((g: string) => g.includes('src/modules/vehicles/'))).toBe(true);
    expect(moduleGlobs.some((g: string) => g.includes('src/modules/platform-admin/'))).toBe(true);
  });

  it('MEM07 — generated partition inventory lists all module directories', () => {
    const invPath = path.join(backendRoot, 'typecheck', 'generated', 'partition-inventory.json');
    const inv = JSON.parse(fs.readFileSync(invPath, 'utf8'));
    const modulesOnDisk = fs
      .readdirSync(path.join(backendRoot, 'src', 'modules'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    const fromShards = inv.moduleShards.flatMap((s: { modules: string[] }) => s.modules).sort();
    expect(fromShards).toEqual(modulesOnDisk);
  });
});