# PRS-U-P5-005 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P5-005 |
| Branch | `cursor/prs-u-p5-005-import-ui-58fb` |
| Base (dispatch) | `main` @ `854fa8b830eb35a6546fa76cd342644b1bb97cd7` (#2944 merge) |
| Owner OD | PRS-OD-002 (CSV research contract) + PRS-OD-001 (MA UI) |
| Status | **MERGED** ([#2945](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2945) merge `541cf64be00cdea4e079bd0aefc88d1699a7b3a1`; certified HEAD `d14622405590cbe55ae2ed5a31aec33f8be16d36`) |
| Scope tier | T0 — `ProspectsView.tsx`, `ProspectCsvImportDialog.tsx`, `api.prospects` + `prospects.types.ts`; T1 — prospects + MA authorities; T2 — nine locale `master.prospects.import.*`, `ChangesView.tsx` |

## Scope delivered

| Item | Detail |
|------|--------|
| Import CTA | Re-enabled **Import CSV** header action → `ProspectCsvImportDialog` |
| File picker | `<input type="file" accept=".csv,text/csv">` + drag/drop; user-selected filename (no demo paths) |
| Template | `GET /admin/prospects/csv/template` via `api.prospects.downloadResearchCsvTemplate` |
| Preview | `POST /admin/prospects/import/preview` multipart `file`; structured summary, header/batch issues, invalid-row table, `previewId` surfaced |
| Errors | 403 permission + `STEP_UP_REQUIRED` fail-closed honest UI (global step-up listener preserved) |
| Preserved | List/pagination, detail deep link, Quick View drawer — unchanged |
| Folded reconciliation (#2944 post-merge) | Local ledger `PRS-P5-U004-MERGED` + `PRS-P5-U005` IN_PROGRESS; U004 evidence MERGED attestation; MOI fragments + MCE reconcile admission |
| PRS-F-002 | **Partial remediation** — real file picker + preview UI (confirm import still deferred) |
| PRS-F-003 | **Partial remediation** — in-UI empty template download (research CSV v1.1) |

## Out of scope

`POST …/import/confirm` UI (P4-005 / later unit), AI enrich jobs, map (U-P5-007), backend changes, Playwright (U-P5-009), production deploy, `hardcoded-copy-inventory.json` refresh commit.

## Validation (local)

```bash
cd frontend && npm run i18n:check
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-render.mjs --write
bash architecture/frontend-ui-ux/scripts/validate-graph.sh
```

Reconcile admission: [`0269fcaf-dec5-496f-aaec-384218b61363.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/0269fcaf-dec5-496f-aaec-384218b61363.json) (`ledger_base_sha` = `854fa8b830eb35a6546fa76cd342644b1bb97cd7`, `target_pull_request` = #2945).

## Independent review

Grok 4.7 **PASS** — Library [`docs/prs-u05005-rr2-final-independent-review-grok47.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/docs/prs-u05005-rr2-final-independent-review-grok47.md); §30.7 https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2945#issuecomment-8131444895

## i18n

Translation keys added under `master.prospects.import.*`; all nine official locales (`de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it`).