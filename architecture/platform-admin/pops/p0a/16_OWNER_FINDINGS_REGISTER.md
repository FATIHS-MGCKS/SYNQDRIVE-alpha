# POPS-P0A — Initial Owner Findings Register (26)

**Recorded at:** 2026-12-14  
**Discovery baseline:** `origin/main` @ `a75cd36a743d362789b9a49f17cb3dede5dfebad`  
**Screenshot files:** **Not available** in execution environment — descriptions preserved from Owner brief only (`OWNER_SCREENSHOT_EVIDENCE_STATUS=DESCRIPTION_ONLY`).

**Classification legend:** `OWNER_REPORTED` · `OWNER_SCREENSHOT_DESCRIPTION` (Owner text — **not** agent visual inspection) · `DIRECT_SCREENSHOT_INSPECTION` (none in P0A) · `CODE_VERIFIED` · `RUNTIME_REPRODUCED` (none in P0A) · `ROOT_CAUSE_VERIFIED` · `PARTIAL` · `UNVERIFIED` · `BLOCKED` · `NOT_APPLICABLE`

| ID | Summary | Evidence class | Preliminary severity | P0B ref |
|----|---------|----------------|----------------------|---------|
| **POPS-F01** | Mixed DE/EN UI | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (`frontend/src/master/platform-ops/*`, severity chips, drawer labels) | Medium | P0B-FE-i18n |
| **POPS-F02** | Multiple platform views, unclear nav | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (legacy `platform-health`, settings monitoring redirect, 7 sections without visible header tabs — missing `tabsAriaLabel`) | Medium | P0B-FE-nav |
| **POPS-F03** | Active problems summary disappears on drawer close | OWNER_REPORTED + **CODE_VERIFIED** (`onOpenIncident` forces `section: 'incidents'`, leaving overview) | High | P0B-FE-state |
| **POPS-F04** | Runbook → generic overview | OWNER_REPORTED + **CODE_VERIFIED** (`RUNBOOK_URLS` relative `docs/...` paths; browser resolves to site origin) | High | P0B-FE-runbook |
| **POPS-F05** | Confusing ops navigation | OWNER_SCREENSHOT_DESCRIPTION + PARTIAL (IA documented UI-8.3; header tabs absent) | Medium | P0B-FE-nav |
| **POPS-F06** | Incident/signal redundancy | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (`buildCriticalSignals` copies incidents) | Medium | P0B-BE-semantics |
| **POPS-F07** | Thin incident descriptions | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (projection summaries only) | Medium | P0B-BE-content |
| **POPS-F08** | Relative timestamps only | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (`formatRelativeDe` only in drawer/overview) | Low | P0B-FE-time |
| **POPS-F09** | Dashboard vs POPS boundary unclear | OWNER_REPORTED + **CODE_VERIFIED** (plan pack + shared `buildDashboardIncidents`, separate surfaces) | High | P0B-XWS-dashboard |
| **POPS-F10** | Incomplete ops UX | OWNER_SCREENSHOT_DESCRIPTION + PARTIAL (post-remediation PASS doc vs current gaps) | Medium | P0B-FE-ux |
| **POPS-F11** | Billing incident “0 seconds ago” | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (billing source incidents use `detectionTime` = compose `generatedAt`; `onsetAuthoritative: false`) | High | P0B-BE-time |
| **POPS-F12** | Empty diagnostics sections | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (diagnostics object present; only `serviceId`/`timestamp`; UI hides those fields) | High | P0B-BE-diagnostics |
| **POPS-F13** | Repeated incident copy | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (timeline duplicates `summary`; impact often mirrors summary) | Medium | P0B-FE-content |
| **POPS-F14** | Processing healthy vs enrichment warning | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (independent dimensions: domain `worker` vs alert `delayedOrStuckJobs` / global critical from billing) | Medium | P0B-BE-health |
| **POPS-F15** | Missing vehicle context on telemetry incidents | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (poll-failure alerts lack per-vehicle expansion in incident DTO) | High | P0B-BE-telemetry |
| **POPS-F16** | Missing queue/job context on enrichment | OWNER_SCREENSHOT_DESCRIPTION + PARTIAL (queue endpoints exist; not bound to incident drawer) | High | P0B-BE-processing |
| **POPS-F17** | Thin billing reconciliation detail | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (count-only `reconciliationDrifts` in overview; no drift rows in incident) | High | P0B-XWS-billing |
| **POPS-F18** | Unknown health without explanation | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (`edge: unknown` hardcoded; unconfigured integrations → unknown/disabled without copy) | Medium | P0B-BE-health |
| **POPS-F19** | Mobile table overflow | OWNER_SCREENSHOT_DESCRIPTION + PARTIAL (sub-tab `overflow-x-auto`; table columns not audited on device in P0A) | Medium | P0B-FE-mobile |
| **POPS-F20** | Duplicate refresh controls | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (hub header + overview card; parallel 60s polls) | Low | P0B-FE-refresh |
| **POPS-F21** | Duplicate incident representations | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (active incidents + critical signals same ids) | Medium | P0B-BE-semantics |
| **POPS-F22** | Integration activation awareness | OWNER_REPORTED + PARTIAL (connectivity summaries exist; Voice/WhatsApp/Resend not in 19-row ops signal contract) | Medium | P0B-XWS-integ |
| **POPS-F23** | Incident persistence questions | OWNER_REPORTED + **CODE_VERIFIED** (no incident table; recompute per request) | High | P0B-BE-persistence |
| **POPS-F24** | Mobile header overlap | OWNER_SCREENSHOT_DESCRIPTION + UNVERIFIED (no production/mobile repro in P0A) | Medium | P0B-FE-mobile |
| **POPS-F25** | Platform critical vs healthy domains | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (`computeGlobalState`: any critical **incident** forces critical even if domain chips healthy) | High | P0B-BE-aggregate |
| **POPS-F26** | Warnings under “Critical Signals” | OWNER_SCREENSHOT_DESCRIPTION + **CODE_VERIFIED** (section title fixed “Kritische Signale”; includes `warning` severity) | Low | P0B-FE-i18n |

## Cross-references (overlap)

- **F06 / F21 / F26** → single semantic cluster (incident vs signal presentation).
- **F11 / F08 / F23** → timestamp / persistence cluster.
- **F12 / F15 / F16 / F17** → diagnostic completeness cluster.
- **F03 / F05 / F02** → navigation / state cluster.
- **F09 / F25 / F14** → health authority / aggregation cluster.

## Evidence reconciliation counts (final admin)

| Metric | Count |
|--------|------:|
| Findings retained | 26 |
| `OWNER_SCREENSHOT_DESCRIPTION` | 21 |
| `OWNER_REPORTED` (primary, no screenshot description) | 5 (F03, F04, F09, F22, F23) |
| `DIRECT_SCREENSHOT_INSPECTION` | 0 |
| `CODE_VERIFIED` (repository) | 20 |
| `PARTIAL` (code/layout incomplete) | 5 |
| `UNVERIFIED` (runtime/mobile) | 1 (F24) |
| `RUNTIME_REPRODUCED` | 0 |