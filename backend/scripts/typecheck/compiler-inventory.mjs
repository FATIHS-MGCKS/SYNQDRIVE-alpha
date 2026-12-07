#!/usr/bin/env node
/**
 * Resolves the effective file set for a tsconfig (OD-CI-01 baseline inventory).
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '../..');

export function resolveTsconfigFiles(tsconfigPath) {
  const abs = path.resolve(tsconfigPath);
  const readResult = ts.readConfigFile(abs, ts.sys.readFile);
  if (readResult.error) {
    throw new Error(ts.formatDiagnostic(readResult.error, ts.createCompilerHost({})));
  }
  const host = ts.createCompilerHost({});
  const parsed = ts.parseJsonConfigFileContent(readResult.config, host, path.dirname(abs));
  return [...parsed.fileNames].map((f) => path.normalize(f)).sort();
}

export function compilerOptionsFingerprint(tsconfigPath) {
  const abs = path.resolve(tsconfigPath);
  const readResult = ts.readConfigFile(abs, ts.sys.readFile);
  const host = ts.createCompilerHost({});
  const parsed = ts.parseJsonConfigFileContent(readResult.config, host, path.dirname(abs));
  const opts = parsed.options;
  const keys = Object.keys(opts).filter((k) => k !== 'configFilePath' && k !== 'pathsBasePath').sort();
  const pick = {};
  for (const k of keys) pick[k] = opts[k];
  return JSON.stringify(pick);
}

function cli() {
  const tsconfig = process.argv[2] ?? path.join(backendRoot, 'tsconfig.json');
  const files = resolveTsconfigFiles(tsconfig);
  const out = {
    tsconfig: path.relative(backendRoot, path.resolve(tsconfig)),
    fileCount: files.length,
    compilerOptionsFingerprint: compilerOptionsFingerprint(tsconfig),
    files,
  };
  if (process.argv.includes('--write')) {
    const outPath = path.join(backendRoot, 'typecheck', 'baseline-compiler-inventory.json');
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, `${JSON.stringify(out, null, 2)}\n`);
    console.log(`WROTE ${outPath} files=${files.length}`);
  } else {
    process.stdout.write(`${JSON.stringify({ fileCount: files.length, files }, null, 2)}\n`);
  }
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('compiler-inventory.mjs')) {
  const invoked = path.resolve(process.argv[1] ?? '');
  if (invoked.endsWith('compiler-inventory.mjs')) cli();
}