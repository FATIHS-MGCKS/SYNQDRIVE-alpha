# PRS-U-P5-007 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P5-007 |
| Branch | `cursor/prs-u-p5-007-geographic-map-cf79` |
| Base (dispatch) | `main` @ `22383e3b41d9538553dda2ef13a08547cd3f2930` (#2946 merge) |
| Owner OD | PRS-OD-017 (geographic view) + PRS-OD-001 (MA UI) |
| Status | **MERGED** ([#2947](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2947) merge `0e9e26ce42e9f821193be2388e0ee4bf48390edd`; certified HEAD `c85f22335d35af5e5d7a9401b044fdf7605b54f0`) |
| Scope tier | T0 — `ProspectsGeographicMap.tsx`, `ProspectsView.tsx` map mode, `api.prospects` + `prospects.types.ts`, `prospects.service` list primary-location projection; T1 — prospects authorities + **PRS-F-016**; **T2** — nine `master.prospects.map.*` locale modules, `ChangesView.tsx`, MA `CURRENT_STATE.md`, platform `PROGRESS_LEDGER.md` (t53u) |

## Scope delivered

| Item | Detail |
|------|--------|
| Remove fiction | Dropped hardcoded `51/7`, random lat/lng on manual-add, and percent-position pseudo-map |
| List API | `ProspectListItemDto` exposes `primaryLatitude` / `primaryLongitude` from primary `ProspectLocation` via single list `include` (no N+1) |
| Map UX | Mapbox GL map with clustering; pins only when `isValidCoord`; unlocated empty state; table/map toggle + deep-link preserved |
| Map data load | Map mode fetches up to `MAP_LIST_LIMIT` (100) rows with same server filters as table |
| Folded reconciliation (#2946 post-merge) | Local ledger `PRS-P5-U006-MERGED` + `PRS-P5-U007` IN_PROGRESS; U006 evidence MERGED attestation; MOI fragments + MCE reconcile admission |
| PRS-F-016 | **Remediated** (map uses stored coordinates only; async geocode deferred U-P5-008) |

## Out of scope

Async geocode job/cache (U-P5-008), Playwright (U-P5-009), import confirm UI, AI enrich, production deploy, fleet map refactors.

## Validation (local)

```bash
cd frontend && npm run i18n:check
bash architecture/scripts/validate-module-registry.sh
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-render.mjs --write
bash architecture/frontend-ui-ux/scripts/validate-graph.sh
```

Reconcile admission: [`0fb2b4eb-1797-4bd2-aed0-7eb0b92ff2c4.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/0fb2b4eb-1797-4bd2-aed0-7eb0b92ff2c4.json) (`ledger_base_sha` = `22383e3b41d9538553dda2ef13a08547cd3f2930`, `target_pull_request` = [#2947](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2947)).

## Independent review

Grok 4.7 **PASS** — Library [`docs/prs-u05007-final-independent-review-grok47.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/docs/prs-u05007-final-independent-review-grok47.md); §30.7 https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2947#issuecomment-8136283218

## i18n

New/changed keys: `master.prospects.map.missingToken`, `unlocatedTitle`, `unlocatedDescription`, `locatedSummary` — all nine official locales. No `...en` spread. **`hardcoded-copy-inventory.json` not committed** (U006 pattern; local `i18n:check` may refresh inventory without committing).

## Remediation (Grok 4.7 rr1 FAIL @ `34d76ae33`)

| Finding | Fix |
|---------|-----|
| IR-P5007-I18N-AUTH-001 / IR-P5007-T2-001 | Restored `frontend/src/i18n/hardcoded-copy-inventory.json` to exact `main@22383e3b` blob; map strings remain in `translations/master.prospects.*` only |
| IR-P5007-CI-001 | Re-run `npm run i18n:check` post-restore; push new HEAD for exact-head CI |

**Remediation HEAD:** `5bb94cb7d` (inventory restore `0a6625d1c`; await exact-head CI + Grok 4.7 re-review on branch tip).