# P2A-R1 runtime edge seal — 2026-11-29

Status: **IMPLEMENTED on PR #2547; not merged, deployed, or production-verified**

## Confirmed changes

- Queue monitoring reports `observed` only when every expected queue is observed.
- Mixed queue reads report `partial`; observed negative evidence remains eligible for current severity while required coverage remains incomplete.
- Unavailable queue counters are `null`, not observed zero.
- Retained BullMQ `failed` counts remain historical metrics and do not independently set queue severity, canonical status, Platform Ops abnormal state, or incidents (OD5).
- A freshly queried bounded monitoring-history aggregate is not treated as fresh source evidence.
- Dashboard exposes composition time separately and leaves unsupported source observation timestamps `null`.

## Validation evidence

- `backend/scripts/run-operational-status-regression.mjs` — PASS.
- `backend/scripts/run-operational-status-service-path.mjs` — PASS, including actual `QueueMonitoringService` producer execution.
- `queue-monitoring.service.spec.ts` — 2/2 PASS in isolated Jest.
- `platform-operational-status.evaluator.spec.ts` — sandbox Jest OOM; equivalent service-path cases PASS through the isolated runtime script.
- Backend `tsc --noEmit` — PASS.
- Backend and frontend production builds — recorded in the PR validation report.

## USR-P3A baseline evidence

At pre-edge-seal head `494ea52cff7e3c8f88d08ed9cf3432ac001148db`, workflow run `46289880901` completed its authority/classification jobs and multiple PostgreSQL suites before `usr-p3a3-full-appmodule-boot.postgres.integration.spec.ts` exhausted the 8192 MiB Node heap (`exit=134`). This is baseline infrastructure/test-process evidence, not a status-contract assertion.
