# POPS-P0A — Partial authority & evidence reconciliation (final admin)

**Recorded at:** 2026-12-14 (Europe/Berlin)  
**Operation:** `SYNQDRIVE_POPS_P0A_FINAL_CERTIFICATION_AND_MERGE_READINESS`

## Evidence classification (corrected)

| Class | Meaning in P0A |
|-------|----------------|
| `OWNER_REPORTED` | Owner narrative in operation brief (not necessarily screenshot-derived) |
| `OWNER_SCREENSHOT_DESCRIPTION` | Owner text describing screenshot content — **not** agent visual inspection |
| `DIRECT_SCREENSHOT_INSPECTION` | **NONE** in P0A |
| `CODE_VERIFIED` | Repository inspection on discovery baseline / PR branch |
| `ROOT_CAUSE_VERIFIED` | **NONE** for production runtime in P0A |
| `RUNTIME_REPRODUCED` | **NONE** |

**Correction:** Prior closeout field `OWNER_FINDINGS_SCREENSHOT_OBSERVED=26` **overstated** inspection. Replace with `OWNER_SCREENSHOT_DESCRIPTION` count where applicable (see `16_OWNER_FINDINGS_REGISTER.md` column `Evidence provenance`).

## Partial authority results

### BILLING_AUTHORITY_RECONCILED → status `PARTIAL_DISCOVERY_COMPLETE`

| Verified (P0A) | Unresolved (P0B) | Why unresolved | Authority | Workstream | P0B |
|----------------|------------------|----------------|-----------|------------|-----|
| Ops uses `BillingAdminService.getOverview()` live | Bilateral KPI port vs dashboard producer certification | OD-MD-BILLING-BILATERAL; #2706 attestation on main after baseline | Billing + Platform Admin | Billing SaaS / MAD P5 | P0B-XWS-billing |
| Reconciliation **count** drives critical incident | Per-drift rows in incident drawer | No DTO on incident path | Billing admin | Billing | P0B-BE-diagnostics |
| Dashboard `billing_snapshot` merged on main | Producer BLOCKED_EXTERNAL narrative vs merged sections | Lifecycle vocabulary; attestations | Platform Admin plan | MAD P5 | Dashboard round-trip |

**P0A completeness:** Billing **consumption** paths for Ops documented — does not require full bilateral closure.

### INTEGRATION_WORKSTREAMS_RECONCILED → `PARTIAL_DISCOVERY_COMPLETE`

| Verified | Unresolved | Why | P0B |
|----------|------------|-----|-----|
| DIMO telemetry + webhook panel in Ops | HM/Smartcar not in 19-row ops contract | HM plan NOT_ADMITTED; contract gap | P0B-XWS-integ |
| Stripe/billing signals via billing overview | Voice/WhatsApp/Resend not ops signal rows | Separate product hubs; communication tab partial | P0B-XWS-integ |
| Integration activation semantics in vehicle layer docs | Ops UI `unknown` for nginx/tls/voice/HM | Readiness mapping + FEUX copy gaps | P0B-BE-health |

### INTEGRATION_LIFECYCLE_DISCOVERY → `PARTIAL_DISCOVERY_COMPLETE`

P0A inventory in `11_` — full activation/monitoring matrix requires P0B production + integration authorities.

### STATUS_SEMANTICS_DISCOVERY → `PARTIAL_UNKNOWN_UNCONFIGURED_GAPS`

| Verified | Unresolved | P0B |
|----------|------------|-----|
| Evaluator + `computeGlobalState` + domain chips documented | DISABLED/NOT_CONFIGURED/NOT_MONITORED not first-class in UI | P0B-BE-health, P0B-BE-aggregate |
| `edge: unknown` hardcoded | Intended edge monitoring semantics | P0B-BE-health |

## Dashboard shared projection (`buildDashboardIncidents`)

| Dimension | Dashboard (Action Center / envelope) | Platform Ops hub |
|-----------|----------------------------------------|------------------|
| Projection function | **Same** `buildDashboardIncidents` | **Same** |
| Health input for incidents | Stub / queue-only projection in Action Center reader | Full `composePlatformHealthSnapshot` + billing admin |
| Billing incidents | `BillingDashboardKpiPort` (gate narrative) | `BillingAdminService.getOverview()` |
| Support incidents | Legacy dashboard path may include | **`supportCriticalOpen: 0`** hardcoded |
| Timestamps | Cached section TTL (e.g. action_center 30s) | Recomputed each request; billing `detectionTime` |
| Severity / IDs | Shared stable keys when same inputs | Same keys when same inputs |
| Cache | Redis read-model | Client poll 60s; no server cache |
| Ownership | MAD read-model **presentation**; not evaluator owner | Ops sub-domain **consumer** + enricher |

**No competing incident engine introduced.** Unresolved semantics → P0B `P0B-XWS-dashboard`, `P0B-BE-semantics`.

## Ledger path `2025-12/`

Contract: `{workstream_id}/{yyyy-mm}/{event_id}.json` (`EVENT_LEDGER_CONTRACT.md`).

**Finding:** All December 2026 milestone fragments in repository use directory **`2025-12/`** (MOI, WBI, BILLING-KPI, POPS). `occurred_at` on POPS fragment is `2026-12-14T09:50:00Z`.

**Classification:** `REPOSITORY_PATH_CONVENTION_IN_USE` — align new POPS fragment with existing cohort; **not** a P0A defect requiring path move (would duplicate `event_id` policy). P0B may record calendar-year path hygiene as governance hygiene only.

## Main advancement since discovery baseline

| SHA | Note |
|-----|------|
| `a75cd36a7` | Original P0A discovery baseline |
| `50a398e24` | HM-P3 scope doc (#2708) — integration context |
| `018defb78` | Billing KPI admitted attestation (#2706) — billing partial reconciliation |
| `018defb7859c3e607bbbda27c95a10c3c2f437d8` | Billing KPI attestation merge (#2706) |
| `e7adf101cf54bd85e278421f8b9b89b2afaa0d87` | Current `origin/main` @ 2026-12-14 merge reconciliation (CBE P0 #2709, V1.2 closeout #2703, HM-P3B reviews #2711, MAD P6-PR3 attestation) |

P0A pack does not require re-discovery of entire platform; intervening merges are **documentation / governance** and do not invalidate P0A code-verified findings. Note CBE P0 and MAD P6-PR3 as **adjacent workstreams** for P0B cross-walk only.

## Governance V1.2

PR [#2691](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2691) merged @ `ba664ba2…`; lifecycle closeout [#2703](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2703) @ `210924a63…` reconciles **Amendment V1.2 ACTIVE** on `main` (header + §15.3). Effective orchestration for new coordination: **V1 + V1.1 + V1.2**.

## P0B coverage integrity (43 findings)

| Set | Count | Retained | Traceability |
|-----|------:|----------|--------------|
| Owner F01–F26 | 26 | YES | `16_` → `18_` rows |
| Additional AF01–AF17 | 17 | YES | `17_` → `18_` |
| **Total** | **43** | **YES** | `18_P0B_DEEP_AUDIT_COVERAGE_MATRIX.md` |

Domains A–H: `20_DISCOVERY_DOMAINS_COMPLETION.md`. Reproduction: 30 scenarios in `13_`. Nine locales: `15_` (P0B execution).

## Merge-readiness note

Administrative merge with `origin/main` required for `PROGRESS_LEDGER.md` generated-tail sync (billing fragment + POPS fragment). **Does not** imply Owner merge authorization for PR #2712.