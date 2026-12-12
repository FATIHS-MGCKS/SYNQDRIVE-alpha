#!/usr/bin/env node
import path from 'node:path';
import { LEDGER_PATH } from './ledger-constants.mjs';
import { loadAndValidateAllEvents, validateLedgerAgainstFragments } from './ledger-lib.mjs';
import { verifyWorkflowSupersedePolicy } from './workflow-supersede-policy.mjs';

const args = process.argv.slice(2);
const skipCiPolicy = args.includes('--skip-ci-policy');
const ledgerArg = args.find((a) => !a.startsWith('-'));
const ledgerPath = ledgerArg ? path.resolve(ledgerArg) : LEDGER_PATH;

try {
  const events = loadAndValidateAllEvents();
  const result = validateLedgerAgainstFragments(ledgerPath);
  process.stdout.write(
    `moi-ledger-validate: OK fragments=${result.fragmentCount} hash=${result.hash.slice(0, 12)}… events=${events.length}\n`,
  );
  if (!skipCiPolicy) {
    verifyWorkflowSupersedePolicy();
    process.stdout.write('moi-ledger-validate: CI supersede policy OK\n');
  }
} catch (err) {
  console.error(`moi-ledger-validate: FAIL ${err.message || err}`);
  process.exit(1);
}