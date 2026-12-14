# POPS-P0A — Security & authorization discovery

## Master Admin access

- **Role:** `MASTER_ADMIN` on all `/api/v1/admin/ops/*` routes.
- **MFA:** `MasterAdminMfaGuard` + step-up for platform settings action on controller class.
- **Evidence:** P2B.1 AUTH01–AUTH16 certification.

## Tenant isolation

- Ops endpoints are **platform-scoped** (cross-tenant aggregates). Drilldown to single org via optional org links in incidents.
- **No** arbitrary tenant log exposure in ops DTOs reviewed; consumer-safe error projection (P2B.4).

## Data exposure boundaries

| Data | Exposed in ops today | Risk |
|------|---------------------|------|
| Org names in incidents | When projection provides | Minimize in P0B |
| Vehicle ids in poll alerts | Not in incident drawer | P0B |
| Billing drift rows | Not in drawer | Correct minimization vs F17 gap |
| Stripe payloads | Not in drawer | Good |
| Raw logs | Not in ops API | Grafana external |

## Grafana / runbooks

- External links open new tab; no credential embedding in API responses (`PlatformOpsToolsDto` redaction patterns per P2B.4 discipline).

## Diagnostics empty vs auth

P0A assesses missing diagnostics as **implementation gap** unless P0B proves intentional RBAC denial.

## Mutations

No acknowledge/resolve/retry endpoints on ops incidents in P0A inventory — **read-only** ops plane (appropriate).

## MFA / step-up

Operators need step-up for platform settings; P0B confirm whether ops overview requires same session freshness as other Master Admin surfaces.