import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  assertFragmentsOnlyScope,
  listChangedFiles,
  parseReconcileAdmission,
  resolveValidateMode,
  RECONCILE_ADMISSIONS_DIR_REL,
} from './moi-ledger-pr-policy.mjs';

const V2_FIXTURE = {
  schema: 'mce.ledger.reconcile.admission.v2',
  operation: 'MCE_LEDGER_RECONCILE',
  authorized: true,
  admission_id: '11111111-1111-4111-8111-111111111111',
  target_pull_request: 42,
  ledger_base_sha: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  issued_at: '2026-12-16T10:00:00.000Z',
  expires_at: '2099-12-31T23:59:59.000Z',
};

test('parseReconcileAdmission rejects stale wrong PR binding', () => {
  const raw = JSON.stringify(V2_FIXTURE);
  assert.throws(() =>
    parseReconcileAdmission(raw, { pullRequest: 99, ledgerBaseSha: V2_FIXTURE.ledger_base_sha }),
  );
});

test('assertFragmentsOnlyScope rejects central ledger or admission touches', () => {
  assert.throws(() =>
    assertFragmentsOnlyScope([
      `${RECONCILE_ADMISSIONS_DIR_REL}/11111111-1111-4111-8111-111111111111.json`,
    ]),
  );
});

function seedMiniRepo() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mce-ledger-push-'));
  execSync('git init -q', { cwd: tmp });
  execSync('git config user.email test@test.local', { cwd: tmp });
  execSync('git config user.name test', { cwd: tmp });
  const ledgerRel = 'architecture/platform-reorientation/PROGRESS_LEDGER.md';
  const eventsRel =
    'architecture/merge-orchestration-infrastructure/ledger/events/MCE-HF/2026-12';
  fs.mkdirSync(path.join(tmp, path.dirname(ledgerRel)), { recursive: true });
  fs.mkdirSync(path.join(tmp, eventsRel), { recursive: true });
  fs.writeFileSync(
    path.join(tmp, ledgerRel),
    '# Ledger\n<!-- MOI_LEDGER_FROZEN_SNAPSHOT_END -->\n<!-- MOI_LEDGER_GENERATED_BEGIN hash=abc-->\n|x|\n<!-- MOI_LEDGER_GENERATED_END -->\n',
  );
  execSync('git add . && git commit -q -m base', { cwd: tmp });
  const base = execSync('git rev-parse HEAD', { cwd: tmp, encoding: 'utf8' }).trim();
  return { tmp, base, ledgerRel, eventsRel };
}

function writeFragment(tmp, eventsRel, id, suffix) {
  const row = Array(12).fill('c');
  row[0] = suffix;
  fs.writeFileSync(
    path.join(tmp, eventsRel, `${id}.json`),
    JSON.stringify({
      schema: 'moi.ledger.event.v1',
      event_id: id,
      workstream_id: 'MCE-HF',
      occurred_at: '2026-12-16T12:00:00Z',
      type: 'MILESTONE',
      payload: { row },
      refs: [],
    }),
  );
}

test('push mode: two sequential fragment-only commits resolve fragments-only', (t) => {
  const { tmp, base, eventsRel } = seedMiniRepo();
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

  writeFragment(tmp, eventsRel, 'f1111111-1111-4111-8111-111111111111', 'HF-1');
  execSync('git add . && git commit -q -m frag1', { cwd: tmp });
  const after1 = execSync('git rev-parse HEAD', { cwd: tmp, encoding: 'utf8' }).trim();
  const mode1 = resolveValidateMode({
    event: 'push',
    beforeSha: base,
    afterSha: after1,
    repoRoot: tmp,
  });
  assert.equal(mode1.mode, 'fragments-only');

  writeFragment(tmp, eventsRel, 'f2222222-2222-4222-8222-222222222222', 'HF-2');
  execSync('git add . && git commit -q -m frag2', { cwd: tmp });
  const after2 = execSync('git rev-parse HEAD', { cwd: tmp, encoding: 'utf8' }).trim();
  const mode2 = resolveValidateMode({
    event: 'push',
    beforeSha: after1,
    afterSha: after2,
    repoRoot: tmp,
  });
  assert.equal(mode2.mode, 'fragments-only');
  assert.deepEqual(
    listChangedFiles(after1, after2, tmp).some((n) => n.includes('PROGRESS_LEDGER')),
    false,
  );
});

test('push mode: ledger change without admission fails', (t) => {
  const { tmp, base, ledgerRel } = seedMiniRepo();
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  fs.appendFileSync(path.join(tmp, ledgerRel), '\n');
  execSync('git add . && git commit -q -m ledger-touch', { cwd: tmp });
  const after = execSync('git rev-parse HEAD', { cwd: tmp, encoding: 'utf8' }).trim();
  assert.throws(() =>
    resolveValidateMode({ event: 'push', beforeSha: base, afterSha: after, repoRoot: tmp }),
  );
});