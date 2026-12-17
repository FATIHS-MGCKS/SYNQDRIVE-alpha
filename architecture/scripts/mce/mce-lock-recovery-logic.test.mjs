import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

/**
 * Documents expected lock recovery when package.json is already merged (shell script contract).
 */
test('lock recovery flags imply reconcile even if package.json unchanged', () => {
  const script = fs.readFileSync(path.join(SCRIPT_DIR, 'mechanical-conflict-recover.sh'), 'utf8');
  assert.match(script, /already reconciled/);
  assert.match(script, /reconcile_lockfile/);
  assert.match(script, /lock_needs_recovery/);
});

test('recover script defines reconcile_lockfile before early return path', () => {
  const script = fs.readFileSync(path.join(SCRIPT_DIR, 'mechanical-conflict-recover.sh'), 'utf8');
  const reconcileIdx = script.indexOf('reconcile_lockfile()');
  const earlyIdx = script.indexOf('already reconciled');
  assert.ok(reconcileIdx > 0 && earlyIdx > reconcileIdx);
});