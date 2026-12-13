import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '../../..');

describe('watchdog-reconcile', () => {
  it('emits report for fixture NEEDS_RECONCILE', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'moi-wd-'));
    const records = path.join(tmp, 'records');
    const events = path.join(tmp, 'events');
    const reportDir = path.join(tmp, 'reports');
    fs.mkdirSync(records, { recursive: true });
    fs.mkdirSync(events, { recursive: true });

    const fixture = JSON.parse(
      fs.readFileSync(
        path.join(
          REPO_ROOT,
          'architecture/merge-orchestration-infrastructure/intents/fixtures/lite02-shadow-tabletop.json',
        ),
        'utf8',
      ),
    );
    const requestId = 'a1b2c3d4-e5f6-4789-a012-3456789abcde';
    fixture.request_id = requestId;
    fs.writeFileSync(path.join(records, `${requestId}.json`), JSON.stringify(fixture, null, 2));

    const event = {
      schema: 'moi.merge.intent.event.v1',
      event_id: 'b2c3d4e5-f6a7-4890-b123-456789abcdef',
      request_id: requestId,
      occurred_at: new Date().toISOString(),
      type: 'NEEDS_RECONCILE',
      meta: { reason: 'test' },
    };
    const evDir = path.join(events, requestId);
    fs.mkdirSync(evDir, { recursive: true });
    fs.writeFileSync(path.join(evDir, `${event.event_id}.json`), JSON.stringify(event, null, 2));

    execSync(`node architecture/scripts/moi/watchdog-reconcile.mjs`, {
      cwd: REPO_ROOT,
      env: {
        ...process.env,
        MOI_RUNTIME_TEST_OPT_IN: '1',
        MOI_INTENTS_RECORDS_DIR: records,
        MOI_INTENTS_EVENTS_DIR: events,
        MOI_WATCHDOG_FIXTURE_MODE: '1',
        MOI_WATCHDOG_REPORT_DIR: reportDir,
      },
      stdio: 'pipe',
    });

    const reports = fs.readdirSync(reportDir).filter((f) => f.startsWith('reconcile-'));
    assert.ok(reports.length >= 1);
    const report = JSON.parse(fs.readFileSync(path.join(reportDir, reports[0]), 'utf8'));
    assert.equal(report.schema, 'moi.watchdog.reconcile.v1');
    assert.ok(report.findings.some((f) => f.code === 'NEEDS_RECONCILE'));
  });
});