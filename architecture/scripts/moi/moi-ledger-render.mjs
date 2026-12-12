#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { LEDGER_PATH } from './ledger-constants.mjs';
import { renderLedgerFile } from './ledger-lib.mjs';

const args = process.argv.slice(2);
const write = args.includes('--write');
const ledgerArg = args.find((a) => !a.startsWith('-'));
const ledgerPath = ledgerArg ? path.resolve(ledgerArg) : LEDGER_PATH;

try {
  const next = renderLedgerFile(ledgerPath);
  if (write) {
    fs.writeFileSync(ledgerPath, next, 'utf8');
    process.stdout.write(`Rendered ${ledgerPath}\n`);
  } else {
    process.stdout.write(next);
  }
} catch (err) {
  console.error(err.message || err);
  process.exit(1);
}