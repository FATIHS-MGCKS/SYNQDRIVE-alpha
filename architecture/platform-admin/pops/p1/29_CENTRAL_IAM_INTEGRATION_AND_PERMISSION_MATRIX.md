# POPS-P1 — Central IAM integration and permission matrix

**Owner binding:** SEC-01 (C) — defense-in-depth via **central IAM** (existing Master Admin guards).

## Principles

| Principle | Implementation |
|-----------|----------------|
| Fail closed | Missing permission → 403 + semantic error |
| Central IAM | No parallel ops-specific user table |
| Step-up MFA | Sensitive diagnostics/logs (`30_`, `25_`) |
| Audit | All writes + sensitive reads logged (`31_`) |

## Permission matrix (logical slugs)

Exact slug additions **pending Owner** (`38_`) — architecture assumes:

| Capability | Permission slug (proposed) | Notes |
|------------|--------------------------|-------|
| View Ops Center | `master.platform.ops.view` | Existing family |
| List incidents | `master.platform.ops.incidents.read` | |
| Ack / investigate / resolve | `master.platform.ops.incidents.write` | |
| View restricted diagnostics | `master.platform.ops.diagnostics.restricted` | Step-up |
| Query logs | `master.platform.ops.observability.query` | Bounded |
| Publish runbooks | `master.platform.ops.runbooks.publish` | Admin |

## Integration points

| Layer | Guard |
|-------|-------|
| REST controllers | Nest guards + permission metadata |
| Diagnostic providers | `ProviderContext.stepUpVerified` |
| Observability Gateway | Permission + rate limit |
| Ingestion internal | Service client / mTLS token — not operator JWT |

## Tenant scope

Master Admin operations are platform-scoped; organization filters still enforce optional scoping when incident carries `organizationIds` — no cross-tenant leakage (P0B not observed; retain tests).

## Relationship to rental IAM

Rental operators do not receive ops permissions via rental roles — separate product guard (`ProductLicenseGuard`).