# Master Dashboard V2 P2C.5 — refresh UX final acceptance

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_P2C5_PR2572_CONFLICT_AND_REGRESSION_REMEDIATION` |
| PR | [#2572](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2572) |
| Owner decision | OD-P2C-04 |
| Branch | `cursor/master-dashboard-p2c5-refresh-ux-90d9` |
| Pre-sync seal SHA | `92f64d3ddbfba0c4b5f12f5adea68e2025ba9d6b` |
| Latest main (sync target) | `55b5ea0e42ef2e11f17aa5db4b6ad9150a0561b7` |
| Refresh authority | `frontend/src/master/dashboard/operational-cache.ts` (`OperationalFetchIntent`, `refreshUi`) |

## P2C.4 baseline acceptance

| Item | Evidence |
|------|----------|
| Merged | PR #2568 → `f71adde0e868f8c08a411c0b9210d503da53b3e9` |
| Pre-merge exact-head | `4073cf400e662290562e23eb9be3d7a4ca06e42c`, run `48187677529`, 15/15, `EVIDENCE_COMPLETE_OK` |
| Post-merge main cert (superseded) | run `48250054448` on `f71adde0` — **`completed` / `cancelled`** (not valid admission) |
| Successor main cert (verified) | SHA `8e1e9bb9ae4b3caff0e6e620aecd5fb8b1870aef`, run `48254048053`, aggregate job `148214060544`, **15/15 PASS**, `EVIDENCE_COMPLETE_OK=YES` |

## Admission sequencing deviation (transparent)

| Fact | Record |
|------|--------|
| Policy | Post-merge main cert (`48250054448`) intended before P2C.5 implementation admission |
| Actual deviation | P2C.5 implementation began while `48250054448` was still **`queued`**, then concluded **`cancelled`** — not a completed 15/15 admission |
| Truthful baseline | P2C.4 pre-merge seal on `4073cf400` remains authoritative for P2C.4; P2C.5 does not retroactively claim `48250054448` as admission |
| P2C.5 certification | Pre-merge `de1b08dd`, run `48344272774`, aggregate `148475136840`, **15/15**, `EVIDENCE_COMPLETE_OK`; merged `a897d131` (#2572); merge-push MD cert `48367731874` **cancelled** |

## CI regression remediation (workflow `48258906032` / job `148174986418`)

| Test | Root cause | Fix |
|------|------------|-----|
| TIME21 / SEC14 (`operational-cache.p2b3-consumer-parity`) | Dispatch `finally` called `commitSnapshot()` without `atResponseReceipt`, marking `currentStatusExpired` true after successful fetch → `platformCritical` false in nav parity | `commitSnapshot({ atResponseReceipt: serverEvaluatedAtMs != null && verificationState === 'VERIFIED' })` on teardown (`f0cd62fb4`) |
| EDGE-01 (`operational-projection.r2`) | Same: verified projection at HTTP response receipt overwritten by inflight teardown snapshot | Same fix |
| SEAL-03 (`operational-projection.r2`) | Same: immediate post-fetch `currentStatusExpired` true before projection tick advance | Same fix |

## Force=true caller audit (UX intent)

| Caller | force | Intent passed | UI impact |
|--------|-------|---------------|-----------|
| `useMasterDashboardOperational` initial | false | `initial` | no refresh chrome |
| `useMasterDashboardOperational` poll | true | **`background`** | background hint only |
| `useMasterDashboardOperational` manual | true | **`manual`** | manual chrome |
| `useMasterNavBadges` load | false | default `initial` | none; coalesces `inflight` |
| Test suites (`fetchOperationalDashboard(true)`) | true | default `manual` | tests only |

**Supersede policy (unchanged):** concurrent `force=true` dispatches supersede; when manual and scheduled background overlap, the **latest** dispatch intent drives `refreshUi`. Resolving “manual always wins visually” would require scheduling policy change → **owner decision (P3), not changed here.**

## Executable suites (permanent)

| Layer | Paths |
|-------|--------|
| Vitest UX | `master-dashboard-p2c5-refresh-ux.test.ts` |
| Vitest concurrency | `master-dashboard-p2c5-refresh-concurrency.test.ts` |
| Vitest lifecycle | `master-dashboard-p2c5-refresh-lifecycle.test.ts` |
| Playwright desktop | `e2e/master-dashboard-p2c5-refresh-acceptance.spec.ts` |
| Playwright mobile/dark | `e2e/master-dashboard-p2c5-refresh-mobile-dark.spec.ts` |
| Gate | `GATE_FRONTEND_DASHBOARD` in `master-dashboard-p2b5-gate-suite-manifest.json` |

Generated certification JSON is written only when `MASTER_DASHBOARD_P2C5_EVIDENCE_DIR` is set (CI artifacts). Repo path `master-dashboard-p2b5-cert-evidence/` is gitignored.

## Authentication and cancellation regression map (gate-bound)

| REF | Regression contract | Executable tests |
|-----|----------------------|------------------|
| REF12 | Cancellation silent / no stale UI | `operational-cache.p2b2.test.ts` (session abort, inflight coalesce); `operational-cache.p2b3-real-transport.test.ts` TIME12, TIME18, ADV07–ADV08 |
| REF13 | Superseded transport must not overwrite newer state | `operational-cache.p2b3-real-transport.test.ts` TIME14, ADV09–ADV10 |
| REF14 | Auth isolation across consumers | `operational-auth-recovery.a01-a10.test.ts` A01–A13 |

## REF01–REF22 verdicts

| ID | Verdict | Primary evidence |
|----|---------|------------------|
| REF01 | **PASS** | `master-dashboard-p2c5-refresh-ux.test.ts` REF01/REF02; Playwright happy load |
| REF02 | **PASS** | Same; sidebar mock operational 200 |
| REF03 | **PASS** | `master-dashboard-p2c5-refresh-lifecycle.test.ts` initial fail→recovery; Playwright initial 500→retry |
| REF04 | **PASS** | Playwright manual refresh `aria-busy` + in-progress copy |
| REF05 | **PASS** | Playwright clock 60s background indicator `aria-hidden` |
| REF06 | **PASS** | Playwright retained incident copy during manual refresh |
| REF07 | **PASS** | Playwright route success after refresh; vitest successful `fetchOperationalDashboard` |
| REF08 | **PASS** | Playwright refresh HTTP 500 retains content; vitest `fetchError` with retained DTO |
| REF09 | **PASS** | `master-dashboard-p2c5-refresh-lifecycle.test.ts` stale semantics + `fetchError` |
| REF10 | **PASS** | `master-dashboard-p2c5-refresh-lifecycle.test.ts` composition receipt unchanged on failed refresh |
| REF11 | **PASS** | Playwright request counter + blocked duplicate clicks; concurrency vitest transport ceiling |
| REF12 | **PASS** | `operational-cache.p2b2` + `operational-cache.p2b3-real-transport` (see map) |
| REF13 | **PASS** | `operational-cache.p2b3-real-transport` ADV10 / TIME14 |
| REF14 | **PASS** | `operational-auth-recovery.a01-a10` |
| REF15 | **PASS** | `master-dashboard-p2c5-refresh-concurrency.test.ts` nav coalesce + shared revision |
| REF16 | **PASS** | Playwright focus stable; manual `aria-disabled` (not native disabled) |
| REF17 | **PASS** | Playwright nine-locale isolated contexts |
| REF18 | **PASS** | Playwright no live-region spam; reduced-motion spin; background non-live |
| REF19 | **PASS** | Playwright `mobile-390` inflight indicator; axe wcag2aa on refresh control (mobile + desktop dark) |
| REF20 | **PASS** | P2C.4 gate + existing dashboard vitest matrix in `GATE_FRONTEND_DASHBOARD` |
| REF21 | **PASS** | Unchanged 60s poll / 15s deadline — no manifest or hook interval edits in P2C.5 |
| REF22 | **PASS** | PR #2572 pre-merge `de1b08dd`, run `48344272774`, aggregate `148475136840`, `EVIDENCE_COMPLETE_OK`; merge main `a897d131` (#2572) |

## Out-of-scope localization debt (unchanged)

- Organizations list filter chrome: hardcoded DE strings (pre-P2C.3 scope).
- Platform-wide locale dictionaries remain partial outside P2C master-dashboard key packs; `i18n:check` guards scoped surfaces only.
- Machine-translated P2C copy is not claimed as legally reviewed native copy.

## Mobile / dark refresh indicators

| Surface | Evidence |
|---------|----------|
| Mobile 390×844 | `master-dashboard-p2c5-refresh-mobile-dark.spec.ts` manual inflight copy + `aria-busy` |
| Dark desktop | Same spec: dark theme + axe serious/critical **0** on refresh button while inflight |

## Concurrency evidence

| Scenario | Evidence |
|----------|----------|
| Nav coalesces inflight operational transport | `master-dashboard-p2c5-refresh-concurrency.test.ts` single API call |
| Dashboard + nav share snapshot revision | Same file revision assert during manual refresh |
| Supersede intent manual→background | Same file `__getActiveOperationalFetchIntentForTests` |
| Playwright transport count while aria-busy | `master-dashboard-p2c5-refresh-acceptance.spec.ts` REF11 |

## UI integrity notes

- Manual control: `aria-disabled` + `pointer-events-none` (focus retained).
- Label width: `min-w-[11.5rem]` to limit layout shift.
- Motion: `motion-reduce:animate-none` on spin icon.