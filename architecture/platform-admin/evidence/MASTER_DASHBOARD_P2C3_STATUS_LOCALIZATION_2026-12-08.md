# Master Dashboard V2 P2C.3 — status localization & accessibility semantics

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_MASTER_DASHBOARD_V2_P2C3_STATUS_LOCALIZATION_AND_ACCESSIBILITY_SEMANTICS` |
| Owner decision | OD-P2C-03 |
| Baseline main | `6f31fde91444e58b35457e10cb9b769088b52d11` (P2C.2 merge #2564) |
| P2C.2 acceptance | PR #2564 @ `f564757ef`; run `47956875097`; job `147122149167`; 15/15; `EVIDENCE_COMPLETE_OK` |
| Post-merge main cert | run `48011452419` @ `6f31fde91` — **PASS** (aggregate job `147301510252`, 15/15, `EVIDENCE_COMPLETE_OK`) |
| P2C.3 PR | #2565 **MERGED** → main via `26f2f195d` |
| P2C.3 final main acceptance | `9651fc48ad13732558e1f2072ed87e49d7ff0d0f`; cert run `48106919118`; aggregate `147639716730`; 15/15; `EVIDENCE_COMPLETE_OK` |

## STS01 — Status presentation inventory

| Surface | Raw before P2C.3 | Authority after |
|---------|------------------|-----------------|
| Overall / platform chip | i18n `overall.*` (ok) | `translateDashboardOverallStatus` |
| Domain pills (sidebar list) | colored dot only (STS12 gap) | visible `domainLevel.*` text in `StatusChip` + `dashboardDomainStatusAriaLabel` |
| Incident / org severity | fallback to raw enum | `translateDashboardSeverity` |
| Readiness dependency checks | `check.status` string | `check.status.*` + `check.name.*` |
| DIMO token poll line | `tokenHealthStatus` raw | `token.*` |
| Resilience postgres/offsite/source | raw status/source enums | `resilienceStatus.*` / `resilienceSource.*` |
| Attention reason codes | unknown codes echoed | `attention.unsupported` |
| Freshness buckets | unknown codes echoed | `status.unsupported` |
| Sidebar footer | already `master.nav.systemStatus*` | unchanged (consistent degraded/unknown) |
| Coverage aggregate (API) | not consumer-rendered on dashboard | **no speculative mapping** — removed unused `freshnessCoverage` / `canonical.*` / queue packs (STS07) |

## STS02 — Canonical mapping authority

- Module: `frontend/src/master/dashboard/master-dashboard-status-presentation.ts`
- i18n: `master-dashboard-p2c3-keys.ts` (+ de + nine-locale pack)

## Acceptance matrix

| ID | Status | Evidence |
|----|--------|----------|
| STS01 | PASS | Inventory above |
| STS02 | PASS | `master-dashboard-status-presentation.ts` |
| STS03 | PASS | `master-dashboard-p2c3-status.test.ts` |
| STS04 | PASS | Unknown enum negative tests |
| STS05 | PASS | No raw enum in wired dashboard paths |
| STS06 | PASS | No backend / DTO changes |
| STS07 | PASS | Semantic mapping only; tones unchanged |
| STS08 | PASS | Retained signals still use `presentationKey` + uncertain copy |
| STS09 | PASS | Sidebar + dashboard share overall/degraded semantics |
| STS10 | PASS | `master-dashboard-p2c3-render-a11y.test.tsx` nine-locale aria-label |
| STS11 | PASS | Nine-locale expand/collapse, focus, readiness labels in render tests |
| STS12 | PASS | Domain pills render localized status text (not color-only dots) |
| STS13 | PASS | No keyboard/focus handler changes |
| STS14 | PASS | No new `aria-live` regions |
| STS15 | PASS | P2C.1/P2C.2 tests unchanged intent |
| STS16 | PASS | Contrast debt documented below |
| STS17 | PASS | exact HEAD `395177b55`: run `48029466829`; aggregate `147368439671`; 15/15; `EVIDENCE_COMPLETE_OK` (seal behavior certified on `f5afd1426` run `48025015824`) |

## STS16 — Remaining accessibility debt (unchanged)

- P2C.4 contrast remediation (OD-P2C-01) **not** implemented.
- Organizations list filter chrome still contains hardcoded DE strings (pre-existing; out of P2C.3 dashboard status scope).

## Deferred

- P2C.4 contrast, P2C.5 refresh UX
- Backend enums / evaluation / polling