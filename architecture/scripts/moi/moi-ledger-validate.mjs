#!/usr/bin/env node
import path from 'node:path';
import { LEDGER_PATH } from './ledger-constants.mjs';
import { loadAndValidateAllEvents, validateLedgerAgainstFragments } from './ledger-lib.mjs';
import { verifyWorkflowSupersedePolicy } from './workflow-supersede-policy.mjs';

const args = process.argv.slice(2);
const skipCiPolicy = args.includes('--skip-ci-policy');
const layerAOnly =
  args.includes('--layer-a-only') ||
  process.env.MCE_LEDGER_LAYER_A_ONLY === '1';
const ledgerArg = args.find((a) => !a.startsWith('-'));
const ledgerPath = ledgerArg ? path.resolve(ledgerArg) : LEDGER_PATH;

try {
  const events = loadAndValidateAllEvents();
  if (layerAOnly) {
    process.stdout.write(
      `moi-ledger-validate: OK layer=a fragments=${events.length} events=${events.length}\n`,
    );
  } else {
    const result = validateLedgerAgainstFragments(ledgerPath);
    process.stdout.write(
      `moi-ledger-validate: OK layer=a+c fragments=${result.fragmentCount} hash=${result.hash.slice(0, 12)}… events=${events.length}\n`,
    );
  }
  if (!skipCiPolicy) {
    verifyWorkflowSupersedePolicy();
    process.stdout.write('moi-ledger-validate: CI supersede policy OK\n');
  }
} catch (err) {
  console.error(`moi-ledger-validate: FAIL ${err.message || err}`);
  process.exit(1);
}