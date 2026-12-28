# PRS-U-P5-008 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P5-008 |
| Branch | `cursor/prs-u-p5-008-geocode-cache-7f84` |
| Base (dispatch) | `main` @ `0e9e26ce42e9f821193be2388e0ee4bf48390edd` (#2947 merge) |
| Owner OD | PRS-OD-017 (geographic / geocode) |
| Status | **IN_PROGRESS** (awaiting exact-head CI + distinct Grok 4.7 review) |
| Scope tier | **T0** — `backend/src/modules/prospects/geocode/*`, `prospects.service` location hooks, `prospects-research-csv-import-confirm.service` post-admit enqueue, `prospects.module`, `workers` `prospects.geocode` queue + processor; **T1** — prospects authorities, OP-014 note, ledger/MOI/MCE reconcile; **T2** — `ChangesView.tsx` only |

## Scope delivered

| Item | Detail |
|------|--------|
| Async geocode | BullMQ queue `prospects.geocode` + `ProspectGeocodeProcessor`; stable `jobId` from `prospectId` + `locationId` + address revision |
| Mapbox forward geocode | Reuses `station-geocode.util` token/country filter + stations relevance floor (≥ 0.5); **no fabricated** coordinates |
| Redis cache | Platform-global key `prs:geocode:v1:{addressRevision}`; **TTL default 30d** (`PRS_GEOCODE_CACHE_TTL_DAYS`); `PRS_GEOCODE_CACHE_ENABLED=false` or TTL ≤ 0 → always re-fetch (OP-014) |
| Triggers | Admin location create/update; research CSV import confirm admitted rows (primary location) |
| Persistence | Sets `MAPBOX` source, accuracy string, `verifiedAt`; failures set `unlocatedReason` codes; manual pin with coords preserved |
| Folded reconciliation (#2947 post-merge) | Local ledger `PRS-P5-U007-MERGED` + `PRS-P5-U008` IN_PROGRESS; U007 evidence MERGED attestation; MOI fragments + MCE reconcile admission |

## Out of scope

Playwright (U-P5-009), production deploy, MA map UI refactors, `hardcoded-copy-inventory.json` commit, P9 readiness.

## Validation (local)

```bash
cd backend && npm test -- --testPathPattern=prospect-geocode
node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only
node architecture/scripts/moi/moi-ledger-render.mjs --write
bash architecture/scripts/validate-module-registry.sh
```

Reconcile admission: [`c24f415d-5345-4948-8bd9-98f323cb5a70.json`](../../platform-reorientation/audits/merge-ci-efficiency/evidence/reconcile-admissions/c24f415d-5345-4948-8bd9-98f323cb5a70.json) (`ledger_base_sha` = `0e9e26ce42e9f821193be2388e0ee4bf48390edd`, `target_pull_request` = [#2948](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2948)).

## Independent review

**Not attested in this PR** — distinct Grok 4.7 review required per coordinator gate (implementer does not post §30.7).

## i18n

**No new user-visible strings** (backend-only unit).

## Remediation (CI boot + Grok rr1 idempotency)

| Finding | Fix |
|---------|-----|
| Nest `WorkersModule` boot — `ProspectGeocodeProcessor` missing `CONFIGURATION(prospectGeocode)` | `ConfigModule.forFeature(prospectGeocodeConfig)` on `WorkersModule` imports (processor runs in worker app context) |
| Duplicate stable `jobId` re-enqueue cleared coords before noop `queue.add` | `getJob` guard skips clear/add for waiting/active/completed jobs; failed jobs removed then re-enqueued; duplicate-add errors swallowed without coordinate wipe |