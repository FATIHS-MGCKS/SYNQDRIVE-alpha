# PRS-U-P5-008 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P5-008 |
| Branch | `cursor/prs-u-p5-008-geocode-cache-7f84` |
| Base (dispatch) | `main` @ `0e9e26ce42e9f821193be2388e0ee4bf48390edd` (#2947 merge) |
| Owner OD | PRS-OD-017 (geographic / geocode) |
| Status | **MERGED** ([#2948](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2948) merge `c9a305d1bfb214fae3738d59d0a6f4b90e27a40a`; certified HEAD `c97057af22266e0c8221a5ded539fb3456fb7aca`) |
| Scope tier | **T0** — `backend/src/modules/prospects/geocode/*`, `prospects.service` location hooks, `prospects-research-csv-import-confirm.service` post-admit enqueue, `prospects.module`, `workers` `prospects.geocode` queue + processor; **T1** — prospects authorities, OP-014 note, ledger/MOI/MCE reconcile; **T2** — `backend/.env.example`, `frontend/src/master/components/ChangesView.tsx` (FALLBACK_ENTRIES only) |

## Scope delivered

| Item | Detail |
|------|--------|
| Geocode plumbing | BullMQ `prospects.geocode` + producer/processor wired; **default disabled** (dual gate: both env flags unset → **false**) |
| Dual gate | `pipelineEnabled` only when both env flags explicit `true` **and** `endpointStorageCompatible` (`isStorageCompatibleGeocodeEndpoint` on configured base; temporary `mapbox.places` → false) |
| While disabled | Producer/processor/service/cache short-circuit before Prisma geocode writes (incl. CSV `enqueuePrimaryLocationForProspect` before `findFirst`), Redis, Mapbox, or `queue.add`; location CRUD + CSV import unchanged vs `main` |
| When explicitly enabled | Mapbox temporary forward geocode + Redis TTL 30d + persistence — **requires Owner-authorized storage-compatible Mapbox plan** (not activated in this PR; Owner HOLD 2026-12-28) |
| Licensing note | Current util uses `mapbox.places` (temporary). Storing/caching results + background enqueue is **not** authorized under temporary terms — enablement gate documents permanent-plan requirement only |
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

Grok 4.7 **PASS** (rr5) — Library [`docs/prs-u05008-final-independent-review-grok47.md`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/docs/prs-u05008-final-independent-review-grok47.md) @ certified HEAD `c97057af22266e0c8221a5ded539fb3456fb7aca`; §30.7 https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2948#issuecomment-8157827784; Owner post-merge authorization **t55s2012** (shared-path approval; HOLD lifted).

## i18n

**No new user-visible strings** (backend-only unit).

## Remediation (CI boot + Grok rr1 idempotency)

| Finding | Fix |
|---------|-----|
| Nest `WorkersModule` boot — `ProspectGeocodeProcessor` missing `CONFIGURATION(prospectGeocode)` | `ConfigModule.forFeature(prospectGeocodeConfig)` on `WorkersModule` imports (processor runs in worker app context) |
| Duplicate stable `jobId` re-enqueue cleared coords before noop `queue.add` | `getJob` guard skips clear/add for waiting/active/completed jobs; failed jobs removed then re-enqueued; duplicate-add errors swallowed without coordinate wipe |

## Remediation (Owner HOLD 2026-12-28 — Mapbox licensing)

| Requirement | Implementation |
|-------------|----------------|
| Default OFF | `PRS_GEOCODE_WORKER_ENABLED` + `PRS_GEOCODE_STORAGE_COMPATIBLE_AUTHORIZED` explicit `true` only; `pipelineEnabled` = both; cache armed only when pipeline armed |
| Disabled path zero I/O | `ProspectGeocodeJobProducerService.enqueue*` / `enqueuePrimaryLocationForProspect` return before Prisma/queue; `ProspectGeocodeService.processJob` + cache + processor guarded |
| No merge / void §30.7 | **Owner HOLD** on #2948 — prior §30.7 on `a772b9a7…` void for merge; coordinator fresh Grok + §30.7 for Supervisor→Owner only |

## Implementer attestation (Owner HOLD remediation)

| Field | Value |
|-------|-------|
| Attested at | 2026-12-28 (Europe/Berlin) |
| Implementer | `bc-dd54b18d-4c9c-5126-8c9c-2e2f2fd27f84` |
| Prior certified HEAD | `a772b9a7e9339535c1b6402c3cf056fec547fbe4` (void for merge per Owner HOLD) |
| Remediation | Default-off pipeline; licensing documented in OP-014 + this evidence |
| §30.7 | **Not posted** by implementer (coordinator only) |
| Merge | **Not authorized** (Owner HOLD) |

## Owner decision — second bounded remediation (2026-12-28 16:34 CET)

| Requirement | Implementation |
|-------------|----------------|
| Dual gate | `PRS_GEOCODE_STORAGE_COMPATIBLE_AUTHORIZED` (default OFF); `pipelineEnabled = workerEnabled ∧ storageCompatibleAuthorized` |
| CSV NB-006 | `enqueuePrimaryLocationForProspect` checks `pipelineEnabled` before `findFirst` |
| Worker-only true | Pipeline remains off; tests prove zero I/O |
| Stale copy | `ChangesView` FALLBACK_ENTRIES + `.env.example` document default-OFF dual gate |
| §30.7 / merge | **Not by implementer** — await coordinator Grok rr4 + §30.7 (`owner_hold_remains`, `merge_ready: false`) |

## Owner directive — endpoint-aware storage (2026-12-28)

| Requirement | Implementation |
|-------------|----------------|
| Endpoint export | `prospectForwardGeocodeEndpointBase`, `isStorageCompatibleGeocodeEndpoint` in `prospect-forward-geocode.util.ts` |
| Config | `endpointStorageCompatible` gates `pipelineEnabled` / `cacheEnabled` with env flags |
| Binding | Temporary `mapbox.places` → pipeline off even when both env flags `true`; regression test in `prospect-geocode.config.spec.ts` |