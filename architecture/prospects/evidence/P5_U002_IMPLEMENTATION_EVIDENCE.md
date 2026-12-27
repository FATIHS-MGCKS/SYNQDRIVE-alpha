# PRS-U-P5-002 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P5-002 |
| Branch | `cursor/prs-u-p5-002-deeplink-b34f` |
| Base (dispatch) | `main` @ `f4812319edd33585fe7a90aadeef12c7d15510cb` (#2938 merge) |
| Owner OD | PRS-OD-006 |
| Status | **IN_PROGRESS** (awaiting exact-head CI + distinct Grok 4.7 review) |
| Scope tier | T0 — `master-nav-url.ts`, `ProspectsView.tsx`, `ProspectDetailView.tsx`, `prospects-url.ts`, `prospects.types.ts`, `api.ts`; T1 — prospects + MA product authorities |

## Scope delivered

| Item | Detail |
|------|--------|
| URL contract | `?view=prospects&prospectId={uuid}` refresh-safe; optional `detailMode=drawer` preserves list + `DetailDrawer` (mock quick view unchanged) |
| Master nav | `buildMasterNavSearch` preserves/strips `prospectId` + `detailMode` like connected-vehicles / PDI patterns |
| Detail load | `api.prospects.getDetailResult` → typed `ProspectDetailDto`; loading / 403 / 404 / generic error surfaces |
| Invalid UUID | Explicit error — no silent fallback to list mock rows |
| List wiring | Row/map open sets `prospectId` in URL (default full-page `ProspectDetailView`) |
| Folded reconciliation (#2938 post-merge) | Local ledger `PRS-P5-U001-MERGED` + `PRS-P5-U002` IN_PROGRESS; U001 evidence MERGED attestation; MOI fragments + MCE reconcile admission |
| i18n | `master.prospects.detail.*` — all 9 locales |

## Out of scope

Quick View drawer full API parity (P5-003), mock import/AI removal (P5-004), import UI (P5-005), map coordinates (P5-007), Playwright (P5-009), backend API changes, production deploy.

## Validation (local)

```bash
cd frontend && npm run i18n:check
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-render.mjs --write
bash architecture/frontend-ui-ux/scripts/validate-graph.sh
```

Reconcile admission: [`621b390b-8ff9-422d-be91-fc29079293f7.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/621b390b-8ff9-422d-be91-fc29079293f7.json) (`ledger_base_sha` = `f4812319edd33585fe7a90aadeef12c7d15510cb`, `target_pull_request` = #2940).

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate (implementer does not post §30.7).

## i18n

Translation keys added under `master.prospects.detail.*`; all nine official locales (`de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it`). Bulk copy sweep deferred to U-P5-006.