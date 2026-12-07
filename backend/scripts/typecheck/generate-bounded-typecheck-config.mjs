#!/usr/bin/env node
/**
 * OD-CI-01: Materialize partition tsconfigs from bounded-typecheck-partitions.json.
 * Each partition is an independent `tsc --noEmit` unit (no project-reference graph).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');
const partitionsPath = path.join(__dirname, 'bounded-typecheck-partitions.json');
const outDir = path.join(backendRoot, 'typecheck', 'generated');

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}

function listModuleDirs() {
  const modulesRoot = path.join(backendRoot, 'src', 'modules');
  return fs
    .readdirSync(modulesRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));
}

function chunkArray(arr, nChunks) {
  const chunks = Array.from({ length: nChunks }, () => []);
  const size = Math.ceil(arr.length / nChunks);
  for (let i = 0; i < nChunks; i++) {
    chunks[i] = arr.slice(i * size, (i + 1) * size);
  }
  return chunks;
}

function moduleIncludeGlobs(moduleNames) {
  return moduleNames.flatMap((m) => [`src/modules/${m}/**/*.ts`, `src/modules/${m}/**/*.tsx`]);
}

function resolveUnitIncludes(unit, _manifest, moduleChunks) {
  if (unit.moduleShardIndex != null) {
    const idx = unit.moduleShardIndex;
    if (idx < 0 || idx >= moduleChunks.length) {
      throw new Error(`invalid moduleShardIndex ${idx} for ${unit.id}`);
    }
    return moduleIncludeGlobs(moduleChunks[idx]);
  }
  return unit.includeGlobs ?? [];
}

function writePartitionTsconfig(unit, includeGlobs) {
  const partitionDir = path.join(outDir, unit.id);
  fs.mkdirSync(partitionDir, { recursive: true });

  const backendRel = '../../../';
  const config = {
    extends: `${backendRel}tsconfig.compiler-options.json`,
    compilerOptions: {
      noEmit: true,
    },
    include: includeGlobs.map((g) =>
      g.startsWith('src/') || g.startsWith('scripts/') || g.startsWith('test/') || g.startsWith('prisma/')
        ? `${backendRel}${g}`
        : g,
    ),
    files: [],
  };

  const outPath = path.join(partitionDir, 'tsconfig.json');
  fs.writeFileSync(outPath, `${JSON.stringify(config, null, 2)}\n`);
  return path.relative(backendRoot, partitionDir);
}

function main() {
  const manifest = readJson(partitionsPath);
  const modules = listModuleDirs();
  const shardCount = manifest.moduleShardCount ?? 6;
  const moduleChunks = chunkArray(modules, shardCount);

  fs.mkdirSync(outDir, { recursive: true });

  const units = [manifest.foundation, ...manifest.units];

  const inventory = {
    schemaVersion: 2,
    mode: 'sequential-noEmit-partitions',
    generatedAt: new Date().toISOString(),
    moduleShardCount: shardCount,
    moduleInventory: modules,
    moduleShards: moduleChunks.map((chunk, i) => ({
      shardIndex: i,
      modules: chunk,
      unitId: `modules-shard-${i + 1}`,
    })),
    partitions: [],
    buildOrder: [],
  };

  const moduleShardUnits = units.filter((u) => u.moduleShardIndex != null);
  const nonModuleUnits = units.filter((u) => u.moduleShardIndex == null && u.id !== manifest.foundation.id);
  const orderedUnits = [manifest.foundation, ...moduleShardUnits, ...nonModuleUnits.filter((u) => u.id !== 'synq')];

  if (units.some((u) => u.id === 'synq')) {
    const synq = units.find((u) => u.id === 'synq');
    if (synq && !orderedUnits.includes(synq)) orderedUnits.splice(1, 0, synq);
  }

  const deduped = [];
  const seen = new Set();
  for (const u of [...units]) {
    if (seen.has(u.id)) continue;
    seen.add(u.id);
    deduped.push(u);
  }

  const buildOrder = deduped.map((u) => u.id);
  inventory.buildOrder = buildOrder;

  for (const unit of deduped) {
    const includes = resolveUnitIncludes(unit, manifest, moduleChunks);
    const rel = writePartitionTsconfig(unit, includes);
    inventory.partitions.push({ id: unit.id, configPath: `${rel}/tsconfig.json`, includeGlobs: includes, references: [] });
  }

  fs.writeFileSync(path.join(backendRoot, 'typecheck', 'tsconfig.typecheck.solution.json'), `${JSON.stringify({ files: [], references: deduped.map((u) => ({ path: `./generated/${u.id}` })) }, null, 2)}\n`);
  fs.writeFileSync(path.join(outDir, 'partition-inventory.json'), `${JSON.stringify(inventory, null, 2)}\n`);

  console.log(`BOUNDED_TYPECHECK_CONFIG_OK partitions=${deduped.length} modules=${modules.length} shards=${shardCount}`);
}

main();