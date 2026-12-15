# POPS-P2 — Central IAM permission mapping (OD-14) (M04)

**Verified baseline (repository @ plan time):** `backend/src/modules/users/platform-permissions/platform-permission.constants.ts` exposes JWT values:

| Verified `PlatformPermissionKey` | JWT string | POPS usage |
|----------------------------------|------------|------------|
| `MASTER_BILLING` | `master-billing` | **Not** expanded for POPS — Billing portal only |
| `UI_AUDIT_MASTER` | `ui-audit-master` | **Deprecated** — do not reuse for ops audit read |
| `UI_AUDIT_RENTAL` | `ui-audit-rental` | Deprecated |
| `UI_AUDIT_OPERATOR` | `ui-audit-operator` | Deprecated |

**Verified interim guard:** `platform-admin.controller` uses class-level `@Roles('MASTER_ADMIN')` + `MasterAdminMfaGuard` — granular ops slugs are **proposed** until POPS-P3.3 enum PR merges.

**Rule:** Do **not** silently merge OD-14 capabilities into a single slug; each row below remains a separately testable permission.

## Proposed `master.platform.ops.*` capabilities

| # | Capability | Status | Proposed permission | MFA | Scope / audit | Negative tests (POPS-P6/P13) |
|---|------------|--------|---------------------|-----|---------------|------------------------------|
| 1 | Operations Center access | Proposed | `master.platform.ops.view` | Session MFA (existing Master Admin) | Platform-wide read entry | JWT without role → 403 |
| 2 | Health read | Proposed | `master.platform.ops.health.read` | No | T1 health snapshots | Missing slug → 403 |
| 3 | Active incident read | Proposed | `master.platform.ops.incidents.active.read` | No | Active lifecycle states | Cross-org id → 404 |
| 4 | Incident history read | Proposed | `master.platform.ops.incidents.history.read` | No | Historical queries | Revoked grant → 403 |
| 5 | Incident acknowledgement | Proposed | `master.platform.ops.incidents.ack` | No | Lifecycle write | Read-only operator → 403 |
| 6 | Investigation initiation | Proposed | `master.platform.ops.incidents.investigate` | No | Lifecycle write | — |
| 7 | Incident resolution | Proposed | `master.platform.ops.incidents.resolve` | No | Lifecycle write | — |
| 8 | Administrative reopen | Proposed | `master.platform.ops.incidents.reopen` | **Step-up** | OD-13 D | No step-up → 403 |
| 9 | Standard diagnostics | Proposed | `master.platform.ops.diagnostics.standard` | No | T1 fields | — |
| 10 | Restricted diagnostics | Proposed | `master.platform.ops.diagnostics.restricted` | **Step-up** | T2 fields | — |
| 11 | Metrics read | Proposed | `master.platform.ops.metrics.read` | No | Observability native | — |
| 12 | Authorized filtered logs | Proposed | `master.platform.ops.logs.query` | **Step-up** | T2 log gateway | — |
| 13 | Integration health read | Proposed | `master.platform.ops.integrations.read` | No | Read-only integrations tab | — |
| 14 | Runbook read | Proposed | `master.platform.ops.runbooks.read` | No | Registry read | — |
| 15 | Investigation progress write | Proposed | `master.platform.ops.investigation.write` | No | OD-16 B shared state | — |
| 16 | Runbook publication | Proposed | `master.platform.ops.runbooks.publish` | **Step-up** | Admin publish | — |
| 17 | Maintenance management | Proposed | `master.platform.ops.maintenance.manage` | **Step-up** | OD-17 scoped windows | — |
| 18 | Authorized audit read | Proposed | `master.platform.ops.audit.read` | **Step-up (OD-14)** | Platform audit trail read; append-only audit of access | No step-up → 403; no audit without slug |
| 19 | Export management report | Proposed | `master.platform.ops.export.management` | **Step-up** | OD-15 profile 1 | Missing underlying read → fail-closed |
| 20 | Export internal technical | Proposed | `master.platform.ops.export.internal` | **Step-up** | OD-15 profile 2 | — |
| 21 | Export external support | Proposed | `master.platform.ops.export.external` | **Step-up** | OD-15 profile 3 | — |

**M04 correction:** Capability **18** previously marked MFA=No — **restored mandatory step-up** per OD-14. Stricter existing Master Admin session MFA remains **additive**, not a substitute for step-up on audit read.

## Data classification (T0–T3)

| Tier | Rule |
|------|------|
| T3 | Never returned — redact at source |
| T2 | Restricted diagnostics, logs, export internals — step-up |
| T1 | Standard ops summaries |
| T0 | Context-limited operational chips |

## Ingestion / workers

Service clients use internal tokens — **not** operator JWT slugs above.

## Implementation subphases

| Work | Subphase |
|------|----------|
| Catalog PR + enum | POPS-P3.3 |
| Route guards wired | POPS-P6.1+ |
| Export permissions | POPS-P9.4 |
| Maintenance | POPS-P5.5 + POPS-P10 |