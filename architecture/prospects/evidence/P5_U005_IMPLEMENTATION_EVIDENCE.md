# PRS-U-P5-005 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P5-005 |
| Branch | `cursor/prs-u-p5-005-import-ui-58fb` |
| Base (dispatch) | `main` @ `854fa8b830eb35a6546fa76cd342644b1bb97cd7` (#2944 merge) |
| Owner OD | PRS-OD-002 (CSV research contract) + PRS-OD-001 (MA UI) |
| Status | **IN_PROGRESS** (awaiting exact-head CI + distinct Grok 4.7 review) |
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

Reconcile admission: [`0269fcaf-dec5-496f-aaec-384218b61363.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/0269fcaf-dec5-496f-aaec-384218b61363.json) (`ledger_base_sha` = `854fa8b830eb35a6546fa76cd342644b1bb97cd7`, `target_pull_request` = _pending_).

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate (implementer does not post §30.7).

## i18n

Translation keys added under `master.prospects.import.*`; all nine official locales (`de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it`).