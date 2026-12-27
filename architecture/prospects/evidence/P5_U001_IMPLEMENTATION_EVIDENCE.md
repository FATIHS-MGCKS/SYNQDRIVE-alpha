# PRS-U-P5-001 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P5-001 |
| Branch | `cursor/prs-u-p5-001-list-pagination-8d58` |
| Base (dispatch) | `main` @ `983e53747dc08600c6e89a349c51f109db8a041a` (#2936 merge) |
| PR base (reconcile pin) | `main` @ `f9d8e79a364abe12c218d9ec6166f6310758321f` (#2933) — [`8112847e-7efd-47e0-a415-522cda512f34.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/8112847e-7efd-47e0-a415-522cda512f34.json) `target_pull_request: 2938` |
| Owner OD | PRS-OD-001, PRS-OD-005 |
| Status | **MERGED** ([#2938](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2938) @ `f4812319edd33585fe7a90aadeef12c7d15510cb`; certified HEAD `d4089a740a492aca625d1de6a6c7636d5d2bfd94`) |
| Scope tier | T0 — `ProspectsView.tsx`, `api.ts`, `prospects.types.ts`; T1 authorities as needed |

## Scope delivered

| Item | Detail |
|------|--------|
| API client | `api.prospects.listPaginated` → `GET /api/v1/admin/prospects` with `page`/`limit`/`cursor`/`search`/`status`/`priority`/`businessType` per [`API_CONTRACT.md`](../API_CONTRACT.md) |
| Types | `frontend/src/lib/prospects.types.ts` aligned with `ProspectListItemDto` |
| UI | `ProspectsView` fetches on mount and on filter/page change; preserves table/map shell; loading, empty, error + page controls |
| Filters | Server: search, status, priority, businessType (enum). Client-only on current page: city, legacy UI status labels without API enum, source |
| DTO mapping | API status/priority/businessType enums → display labels; list fields mapped to row model; detail/mock import/AI timers unchanged (P5-002…004) |
| Folded reconciliation (#2936 post-merge) | Local ledger `PRS-P4-U008-MERGED` + `PRS-P5-U001` IN_PROGRESS; U008 evidence MERGED attestation; MOI fragments + MCE reconcile admission |
| i18n | `master.prospects.load.*`, `master.prospects.pagination.*` — all 9 locales |

## Out of scope

Deep-link route (P5-002), Quick View real detail (P5-003), mock import/AI removal (P5-004), import UI (P5-005), map coordinates (P5-007), Playwright (P5-009), backend API changes.

## Validation (local)

```bash
cd frontend && npm run i18n:check
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-render.mjs --write
bash architecture/frontend-ui-ux/scripts/validate-graph.sh
```

## Independent review

Grok 4.7 **PASS** — Library [`docs/prs-u05001-final-independent-review-grok47-rr3.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/docs/prs-u05001-final-independent-review-grok47-rr3.md); §30.7 https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2938#issuecomment-8114919165

## i18n

Translation keys added under `master.prospects.*`; all nine official locales (`de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it`). Bulk copy sweep deferred to U-P5-006.