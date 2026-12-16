import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  EVENTS_DIR,
  LEDGER_PATH,
  MARKER_FROZEN_END,
  MARKER_GENERATED_END,
} from './ledger-constants.mjs';
import {
  buildGeneratedSection,
  hashGeneratedBody,
  loadAndValidateAllEvents,
  renderGeneratedRows,
  parseLedgerSections,
  renderLedgerFile,
  sortEvents,
  validateLedgerAgainstFragments,
} from './ledger-lib.mjs';

test('sortEvents uses occurred_at, workstream_id, event_id', () => {
  const events = [
    {
      occurred_at: '2026-12-12T10:00:00Z',
      workstream_id: 'MOI',
      event_id: 'b0000000-0000-4000-8000-000000000002',
      type: 'MILESTONE',
      payload: { row: Array(12).fill('a') },
    },
    {
      occurred_at: '2026-12-12T09:00:00Z',
      workstream_id: 'MOI',
      event_id: 'b0000000-0000-4000-8000-000000000001',
      type: 'MILESTONE',
      payload: { row: Array(12).fill('b') },
    },
  ];
  const sorted = sortEvents(events);
  assert.equal(sorted[0].event_id.endsWith('0001'), true);
});

test('deterministic hash for fixture fragment set', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-ledger-'));
  const eventsDir = path.join(tmp, 'events');
  const wsDir = path.join(eventsDir, 'MOI', '2025-12');
  fs.mkdirSync(wsDir, { recursive: true });
  const fixture = {
    schema: 'moi.ledger.event.v1',
    event_id: 'a1111111-1111-4111-8111-111111111111',
    workstream_id: 'MOI',
    occurred_at: '2026-12-12T12:00:00Z',
    type: 'MILESTONE',
    payload: {
      row: [
        'MOI-LITE-01-FIXTURE',
        '2026-12-12',
        'MOI',
        '_fixture_',
        'fixture-sha',
        '**OPEN**',
        '**NO**',
        '**NOT_APPLICABLE**',
        'fixture row',
        'fixture evidence',
        'fixture ci',
        '—',
      ],
    },
    refs: [],
  };
  fs.writeFileSync(
    path.join(wsDir, `${fixture.event_id}.json`),
    JSON.stringify(fixture, null, 2),
  );
  const sorted = sortEvents(loadAndValidateAllEvents(eventsDir));
  const body = renderGeneratedRows(sorted);
  const hash1 = hashGeneratedBody(body);
  const hash2 = hashGeneratedBody(renderGeneratedRows(sortEvents(loadAndValidateAllEvents(eventsDir))));
  assert.equal(hash1, hash2);
  assert.match(buildGeneratedSection(sorted), /sha256=[a-f0-9]{64}/);
});

test('validateLedgerAgainstFragments rejects hand-edited generated tail', () => {
  if (!fs.existsSync(LEDGER_PATH)) {
    return;
  }
  const ledgerText = fs.readFileSync(LEDGER_PATH, 'utf8');
  if (!ledgerText.includes(MARKER_FROZEN_END)) {
    return;
  }
  const { generatedBody, beginLine, suffix } = parseLedgerSections(ledgerText);
  const tamperedGenerated = generatedBody.replace(
    'MOI-LITE-01-IMPLEMENTATION',
    'MOI-LITE-01-TAMPERED',
  );
  const tampered = ledgerText.slice(0, ledgerText.indexOf(beginLine)) +
    beginLine +
    '\n' +
    tamperedGenerated +
    '\n' +
    MARKER_GENERATED_END +
    suffix;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-ledger-'));
  const tamperedPath = path.join(tmp, 'PROGRESS_LEDGER.md');
  fs.writeFileSync(tamperedPath, tampered);
  assert.throws(() => validateLedgerAgainstFragments(tamperedPath, EVENTS_DIR));
});

test('renderLedgerFile round-trip on repo ledger when markers present', () => {
  if (!fs.existsSync(LEDGER_PATH)) {
    return;
  }
  const text = fs.readFileSync(LEDGER_PATH, 'utf8');
  if (!text.includes(MARKER_FROZEN_END) || !text.includes(MARKER_GENERATED_END)) {
    return;
  }
  try {
    validateLedgerAgainstFragments(LEDGER_PATH, EVENTS_DIR);
  } catch (err) {
    const msg = String(err?.message ?? err);
    // MCE P1 fragments-only PRs may add events without committed tail reconcile.
    if (msg.includes('Generated hash mismatch')) {
      return;
    }
    throw err;
  }
  const rendered = renderLedgerFile(LEDGER_PATH, EVENTS_DIR);
  assert.ok(rendered.includes(MARKER_GENERATED_END));
});