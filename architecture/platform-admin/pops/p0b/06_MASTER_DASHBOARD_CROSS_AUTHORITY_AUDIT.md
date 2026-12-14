# POPS-P0B — Master Dashboard cross-authority audit

**Priority:** Mandatory (Owner control §7).  
**Baseline:** `main` @ `6d84fec88` (includes MAD P6-PR3 queue/worker intelligence merged).

## Shared projection — independently verified

| Fact | Verdict |
|------|---------|
| `buildDashboardIncidents()` is **one composer** | **CONFIRMED** — `platform-operational-dashboard-projection.ts` |
| Ops hub consumes it | `PlatformOpsService.loadContext` |
| Legacy operational dashboard | `PlatformDashboardService.composeOperationalDashboard` |
| Master Dashboard V2 Action Center | `MasterDashboardActionCenterSectionReader` |

## Input divergence matrix (material items)

| Data item | Canonical producer | Dashboard / Action Center | POPS Ops hub | Conflict risk |
|-----------|-------------------|---------------------------|--------------|---------------|
| Platform health for incidents | `composePlatformHealthSnapshot` | Action Center: **queue-only stub** (`buildPlatformHealthProjectionForIncidents`) | Full snapshot | **HIGH** — alerts missing in Action Center composition |
| Billing commercial incidents | Billing SaaS / KPI port (admitted) | `BillingDashboardKpiPort` → **blocked external adapter** → `null` | `BillingAdminService.getOverview()` live | **HIGH** — Ops shows billing incidents when dashboard channel blocked |
| Support critical open | Support module stats | `loadSupportSnapshot` → may be >0 | **`supportCriticalOpen: 0` hardcoded** | **HIGH** |
| Resilience | `PlatformResilienceStatusService` | Same | Same | Low |
| `evaluatedAt` | Compose clock | Per-reader `evaluationNow` | `loadContext.generatedAt` | **MEDIUM** — ages differ per surface timing |
| Org counts on overview | Attention aggregation | Dashboard adds org attention set | Incident `organizationIds` often empty | **MEDIUM** |
| Caching | MAD read-model Redis TTL | 30s action_center sections | No server cache; 60s FE poll | **MEDIUM** — freshness differs |

## Approved decisions — not invalidated

- Master Dashboard plan pack boundaries (PAD-DEC, OD-MD) remain **binding for Dashboard work**.
- POPS-P0B **does not** modify Dashboard code or reverse merged P6-PR3 attestations.

## Authority conflicts (for P1)

| ID | Conflict |
|----|----------|
| **XWS-01** | Two commercial billing **ingress** paths to same incident IDs (port blocked vs admin service live). |
| **XWS-02** | Support incidents suppressed in Ops only. |
| **XWS-03** | Action Center vs Ops **alert inventory** asymmetry (health stub). |
| **XWS-04** | Three global health narratives: evaluator `overallStatus`, ops `computeGlobalState`, incident severities. |

## Contradictory UI surfaces?

**YES — conditionally.** Same stable incident **id** can appear on Ops and not on Action Center (billing port block), or support incident on dashboard fat DTO but not Ops. Owner can see **different counts** without code bug in projection math — **input wiring** bug/omission.

## P1 coordination required

Bilateral billing KPI producer, support snapshot parity, certified Action Center health input, explicit “projection-only” contract vs persistence — see `24_`.