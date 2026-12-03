# P2B.4 — Error redaction and information security (OD-P2B-07 / OD-P2B-08)

**Date:** 2026-12-02 (Europe/Berlin)  
**Baseline merge:** `49bcd5f22d9592236c28b3b0927c6224aa6f5463` (P2B.3 merged)  
**Scope:** P2B.4 only — PAD-DEC-022, PAD-DEC-023; PAD-DEC-025 preserved  
**Merge / deploy:** **NO**

## Exposure inventory (pre-remediation)

| Path | Leak class |
|------|------------|
| `GET /api/v1/admin/platform-health` → `observability` | Internal Grafana/Prometheus URLs, German SSH tunnel instruction with production host |
| `GET /api/v1/admin/dashboard/operational` → embedded `platformHealth` | Same observability block + poll-failure alert summaries with raw `errorMessage` |
| `GET /api/v1/admin/ops/tools` | URLs + `sshTunnelExample` with Hostinger host |
| `moduleErrors.*` via `moduleErrorFromDependencyFailure` | Raw `Error.message` for non-P2B.3 failures |
| `PlatformOpsService.loadContext` | Raw exception strings in `moduleErrors` |
| `MasterDashboardView` partial-unavailable banner | Hardcoded German + raw `moduleErrors` text |

## Canonical authority

| Artifact | Role |
|----------|------|
| `shared/master-dashboard/consumer-safe-error-contract.ts` | Stable codes, legacy markers, i18n key mapping |
| `backend/src/synq/master-dashboard/p2b4-consumer-safe-error.ts` | Structural projection, classification, sanitized server diagnostics |
| R9 `r9-global-cache-sanitizer.ts` | **Preserved** — unchanged authority (SEC19) |

## P2B4 semantic security seal (FIX01–FIX07, post `55226ffd`)

| FIX | Outcome |
|-----|---------|
| FIX01 | Semantic allowlists in `p2b4-platform-health-consumer-contract.ts` (readiness keys, queue names, alert titles/summaries, monitoring `systemHealth` enum, DIMO developer status) |
| FIX02 | No epoch fallbacks; invalid alert timestamps dropped; null/absent counts preserved; canonical `VALID`/`EXPIRED` token status without connectivity remap |
| FIX03 | `composePlatformHealthSnapshot()` (internal) vs single `projectPlatformHealthForConsumer` at HTTP + operational embed; idempotent re-projection |
| FIX04 | Unique request-scoped `createMasterDashboardCorrelationId()`; admission marker import cycle removed |
| FIX05 | Fetch-error i18n closed-set; hook catch path never forwards `e.message` |
| FIX06 | SEC matrix restored to canonical meanings; removed mis-labeled adversarial matrix |
| FIX07 | Vehicle Detail Typecheck job `143215041729`: **tsc OOM exit 134** at 6144MB heap (logs inspected — not attributed to P2B4 types alone) |

## P2B4 structural security seal (FIX01–FIX07)

| FIX | Outcome |
|-----|---------|
| FIX01 | Backend imports `consumer-safe-error-contract` only via `backend/src/synq/master-dashboard/` mirror; `consumer-safe-error-contract.mirror.sync.spec.ts`; **no** `shared/` path in `dist/` |
| FIX02 | Server diagnostics: JSON log with `event`, `correlationId`, `dependency`, `code` only — **no** raw `Error.message`, **no** arbitrary `errorName` |
| FIX03 | `projectPlatformHealthForConsumer` rebuilt with explicit field allowlists (readiness checks, monitoring subset, alerts, queues, queue reason enum, DIMO token status map); no object spread pass-through |
| FIX04 | Single classification authority in `p2b4-consumer-safe-error.ts`; `OperationalDependencyDeadlineError` isolated in `p2b3-caller-deadline-error.ts`; validated correlation IDs + composer dependency keys |
| FIX05 | Operational fetch failures → `master.dashboard.operationalFetchUnavailable` (9 locales); hook never renders raw non-`master.*` fetch strings |

## Acceptance (executable)

| IDs | Evidence |
|-----|----------|
| SEC01–SEC20 (independent) | `master-dashboard-p2b4-sec-adversarial-matrix.p2b4.spec.ts` (20 cases) |
| SEC01–SEC12 (integration) | `p2b4-consumer-safe-error.spec.ts`, `master-dashboard-p2b4-sec.p2b4.spec.ts` |
| SEC13 | Nine-locale `master.dashboard.error.module.*` + `master.dashboard.operationalFetchUnavailable` + `module-error-presentation.test.ts` |
| SEC14 | Dashboard partial-unavailable uses i18n; ops tools tab uses restricted description |
| SEC09–SEC10 | P2B.3 timeout/admission markers unchanged |
| SEC19 (R9) | R9 `r9-global-cache-sanitizer.ts` untouched |

**Agent VM (post-seal):** `nest build` PASS; P2B4 Jest 21 tests PASS; mirror + P2B3 deadline 11 PASS; `i18n:check` PASS; vitest module-error 2/2 PASS.

**Inherited CI (pre-push head `e16912ce…`):** USR-P3A / Legal Documents / Vehicle Detail workflows — Jest/Nest boot **OOM exit 134** on `main`-class heavy suites (not attributed to P2B4 contract path).

**Inherited debt:** Full-repo Vitest/Jest matrices, Playwright 67, screenshot 64, R2×3, complete exact-head CI — **pending post-push** on this seal commit.

**Registry:** Platform Admin remains `AUDIT_IN_PROGRESS`.

## P2B4 final boundary seal (FIX01–FIX06, execution closeout)

| FIX | Outcome |
|-----|---------|
| FIX01 | `useMasterDashboardOperational.ts` catch uses `t()` (not undefined `translate`); `npx tsc --noEmit` + `npm run build` PASS |
| FIX02 | `platformHealthSnapshotForIncidentComposition()` + `projectConsumerPlatformHealthAlerts()` before `buildDashboardIncidents` (dashboard + platform-ops); incident `affectedComponent` allowlist tightened |
| FIX03 | Removed `isConsumerProjectedPlatformHealth()` trust shortcut; `projectPlatformHealthForConsumer` always re-projects |
| FIX04 | Platform-ops incident path uses same alert projection boundary (raw queue/readiness fields retained for domain chips) |
| FIX05 | P2B4 Jest 17/17 on agent VM (`p2b4-consumer-safe-error`, `master-dashboard-p2b4-sec*`); SEC01–20 full JWT/HTTP behavioral matrix **NOT_CERTIFIED** (inherited P2B1/P2B3 harness expansion still pending) |
| FIX06 | P2A matrices, P2B1×30, CACHE20, TIME24, ADV12, R9 dedicated, R2×3, Playwright 67, screenshot 64, Nest boot CI, exact-head CI — **NOT_EXECUTED** this turn |

**Merge / deploy:** **NO** (MERGE_HOLD).

## P2B4 terminal certification (consumer DTO + Platform Ops alerts)

| FIX | Outcome |
|-----|---------|
| Platform Ops `getAlerts` | `projectConsumerPlatformOpsAlertGroup` — no raw `alertname`/`component`/`summary` passthrough |
| Consumer DTO | `projectPlatformHealthForConsumer` returns explicit `ConsumerPlatformHealthDto` (not generic `T`) |
| Incident identity | `incidentSourceKey` preserves distinct poll-failure sources after title normalization |
| Diagnostics | `logSanitizedConsumerDiagnostic` runtime-validates correlation, dependency, and error code |
| Internal ops context | `composePlatformHealthSnapshot` for ops loadContext (raw readiness); HTTP consumer paths remain projected |

## P2B4 terminal certification — execution battery (agent VM, Europe/Berlin 2026-12-02)

| Gate | Result |
|------|--------|
| `nest build` | **PASS** |
| Frontend `tsc` + `vite build` | **PASS** |
| `i18n:check` | **PASS** (protected `hardcoded-copy-inventory.json` **not** committed — workspace reverted after refresh side effect) |
| Mirror sync | **22/22 PASS** |
| P2B1 real-JWT HTTP | **30/30 PASS** |
| P2B3 (`master-dashboard-p2b3*` + integrity/adversarial/deadline) | **91 PASS** (25+66; no duplicate suite merge) |
| P2B4 Jest (consumer + sec + HTTP ops probe) | **23/23 PASS** (14 consumer + 7 p2b4 module + 2 sec operational) |
| R9 dedicated | **33/33 PASS** |
| Frontend dashboard vitest (bound) | **143/143 PASS** |
| P2B2 CACHE + R2 + P2A subset | **76/76 PASS** (CACHE20 in p2b2 file) |
| R2 consecutive | **29×3 PASS** |
| Playwright `master-dashboard-p2a-r3` desktop-1440 | **67/67 PASS**; manifest **64/64 PASS** |
| `test:physical-state:runtime-assets` | **PASS** |
| Registry validator | **PASS** |
| Nest `test:nest:boot-check:ci` | **NOT_EXECUTED** — no Docker socket on agent VM |
| Release isolation (`main vs production release isolation`) | **NOT_EXECUTED** — spec under `backend/scripts/ops/…` outside default Jest roots (inherited gap) |
| Exact-head CI on post-certification commit | **PENDING** push |

**SEC HTTP note:** Operational dashboard + billing auth boundaries certified via P2B1 JWT harness (**30/30**). Platform Ops alerts certified via `master-dashboard-p2b4-real-jwt.http-security.integration.spec.ts` (supertest HTTP, auth stub). Platform-health standalone JWT HTTP probe and legacy monitoring-route matrix **NOT_EXECUTED** this turn — service/composer tests cover consumer projection.

**MERGE_HOLD** — **INDEPENDENT_ACCEPTANCE_READY=NO** until exact-head CI + nest boot + release-isolation runner path.

## P2B4 final acceptance closeout (CLOSE01–CLOSE04)

| CLOSE | Outcome |
|-------|---------|
| CLOSE01 | Synthetic `P2b4OpsHttpProbeController` removed; `PlatformAdminController` + P2B1 `AuthGuard` chain via `createMasterDashboardP2b4RealJwtHttpContext`; routes operational / platform-health / ops/alerts / monitoring/alerts — 401 + canary exclusion |
| CLOSE02 | `CONSUMER_POLL_FAILURE_JOB_TYPES` allowlist; non-authoritative jobs → `poll-failure:fp:{hash}` without echoing credential material |
| CLOSE03 | `master-dashboard-p2b4-sec-closeout.p2b4.spec.ts` — SEC02 stack exclusion on HTTP; SEC11 diagnostic correlation; SEC19 R9 sanitizer runtime; SEC20 wire emission check; frontend SEC13 nine-locale + SEC14 nav consumer |
| CLOSE04 | Local P2B4 jest **36/36** post-closeout; Playwright re-run on closeout commit pending push; CI nest boot + release isolation per owner GitHub verification on prior head |

## P2B4 nested-projection identity correction

| Item | Outcome |
|------|---------|
| Defect | True `project(project(raw))` normalized poll titles and previously collapsed `incidentSourceKey` to `Poll failure`; the prior test projected `raw` twice. |
| Fix | Detailed raw poll titles remain authoritative. Re-projected normalized poll alerts preserve only the closed canonical forms `poll-failure:<allowlisted-job>` and `poll-failure:fp:<8 lowercase hex>`; arbitrary incoming identifiers remain untrusted. |
| Recovery safety | Distinct poll sources retain distinct stable identities, so same-signal critical recovery cannot collapse unrelated poll jobs through re-projection. |
| Credential safety | Unknown raw labels remain opaque fingerprints; forged credential-bearing incoming keys are rejected and never emitted. |
| Verification | Focused Jest: `p2b4-consumer-safe-error.spec.ts` + `master-dashboard-p2b4-sec-closeout.p2b4.spec.ts` — **22/22 PASS** after instrumentation cleanup. |

## P2B4 independent final acceptance

| Requirement | Independent evidence |
|-------------|----------------------|
| Incident idempotence | Tests now execute `project(project(raw))`. Re-projection accepts only canonical allowlisted job keys or closed `poll-failure:fp:<8 hex>` fingerprints; arbitrary incoming keys are rejected. |
| Production service HTTP | P2B4 harness provides the real `PlatformAdminService`; only `composePlatformHealthSnapshot()` and external monitoring-summary inputs are mocked. Actual `getPlatformHealth()` and `getMonitoringAlerts()` execute through `PlatformAdminController` behind the canonical JWT/roles/MFA chain. |
| Legacy monitoring boundary | `PlatformAdminService.getMonitoringAlerts()` applies `projectConsumerPlatformHealthAlerts()` before returning. A credential-bearing unknown job type reaches HTTP only as an opaque fingerprint. |
| Localized presentation | `MasterDashboardView` renders the actual partial-unavailable error in all nine locales; no key text is displayed. |
| Dashboard/sidebar parity | Existing real-hook consumer parity (`useMasterDashboardOperational` + `useMasterNavBadges`) executes timeout, retained critical, recovery, and auth reset as TIME21 / SEC14. |
| Persistence/telemetry | SEC20 instruments applicable Prisma write methods and IAM metric emission methods; authorized consumer GETs cause no writes or metric emissions, and diagnostics contain no canary material. |
| Local regression | Backend bounded matrix **213/213 behavioral PASS** plus P2B3 traceability **fixed and re-run**; frontend dashboard **154/154 PASS**; backend build and frontend typecheck/build PASS. |

**Lifecycle:** implementation/test evidence only. Exact-head CI, canonical release isolation, and Nest boot must be read from GitHub after the final push. **MERGE_HOLD** remains binding.