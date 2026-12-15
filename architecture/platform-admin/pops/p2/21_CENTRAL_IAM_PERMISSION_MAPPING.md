# POPS-P2 — Central IAM permission mapping (OD-14)

**Namespace:** `master.platform.ops.*` (proposed; reconcile before enum changes).  
**Today:** `platform-admin.controller` uses `@Roles('MASTER_ADMIN')` class guard — **not** granular ops slugs.

## Functional capability mapping

| # | Capability | Existing canonical permission | Proposed permission | MFA | Backend guard | FE visibility |
|---|------------|------------------------------|---------------------|-----|---------------|---------------|
| 1 | Operations Center access | `MASTER_ADMIN` role only | `master.platform.ops.view` | Session MFA (existing) | `MasterAdminMfaGuard` + permission | Nav item |
| 2 | Health read | — | `master.platform.ops.health.read` | No | Route metadata | Overview/System tabs |
| 3 | Active incident read | — | `master.platform.ops.incidents.active.read` | No | API + list | Incidents tab |
| 4 | Incident history read | — | `master.platform.ops.incidents.history.read` | No | Historical queries | Incidents filters |
| 5 | Incident acknowledgement | — | `master.platform.ops.incidents.ack` | No | Lifecycle write | Drawer action |
| 6 | Investigation initiation | — | `master.platform.ops.incidents.investigate` | No | Lifecycle write | Drawer action |
| 7 | Incident resolution | — | `master.platform.ops.incidents.resolve` | No | Lifecycle write | Drawer action |
| 8 | Administrative reopen | — | `master.platform.ops.incidents.reopen` | **Step-up** | OD-13 D | Restricted action |
| 9 | Standard diagnostics | — | `master.platform.ops.diagnostics.standard` | No | Provider orchestrator | Diagnostics panel |
| 10 | Restricted diagnostics | — | `master.platform.ops.diagnostics.restricted` | **Step-up** | T2 fields | Gated sections |
| 11 | Metrics read | — | `master.platform.ops.metrics.read` | No | Observability native | Observability tab |
| 12 | Authorized filtered logs | — | `master.platform.ops.logs.query` | **Step-up** | Log gateway | Observability tab |
| 13 | Integration health read | — | `master.platform.ops.integrations.read` | No | Integrations tab API | Integrations tab |
| 14 | Runbook read | — | `master.platform.ops.runbooks.read` | No | Registry read | Drawer |
| 15 | Investigation progress write | — | `master.platform.ops.investigation.write` | No | OD-16 shared state | Checklist/notes |
| 16 | Runbook publication | `MASTER_ADMIN` (interim) | `master.platform.ops.runbooks.publish` | **Step-up** | Admin-only publish | Admin tooling |
| 17 | Maintenance management | — | `master.platform.ops.maintenance.manage` | **Step-up** | OD-17 | System/maintenance UI |
| 18 | Authorized audit read | Activity log patterns | `master.platform.ops.audit.read` | No | Reuse audit patterns | Optional link |
| 19 | Export management report (PDF) | — | `master.platform.ops.export.management` | **Step-up** | OD-15 P1 | Export dialog |
| 20 | Export internal technical | — | `master.platform.ops.export.internal` | **Step-up** | OD-15 P2 | Export dialog |
| 21 | Export external support | — | `master.platform.ops.export.external` | **Step-up** | OD-15 P3 | Export dialog |

## Consolidation notes

| Proposal | Action |
|----------|--------|
| Merge 3+4 if Owner prefers single incident read slug | Document in admission amendment |
| Reuse `MASTER_BILLING` pattern for delegate MFA | Pattern only — **no** billing permission expansion |
| Ingestion workers | Service client / internal token — **not** operator JWT |

## Data classification (T0–T3)

| Tier | Rule |
|------|------|
| T3 | Never returned — redact at source |
| T2 | Restricted diagnostics + logs + export internals — step-up |
| T1 | Standard ops summaries |
| T0 | Context-limited operational chips |

## Negative tests (mandatory per capability)

Planned in POPS-P6/P13: JWT without slug → 403; revoked permission → 403; cross-tenant resource id → 404/403; export without underlying read → fail-closed.

## Implementation phase

| Work | Subphase |
|------|----------|
| Catalog PR + enum | POPS-P3.3 |
| Route guards wired | POPS-P6.1+ |
| Export permissions | POPS-P9.4 |
| Maintenance | POPS-P5.5 + POPS-P10 |