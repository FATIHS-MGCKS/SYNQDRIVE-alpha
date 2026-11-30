# P2B.1 — Authorization access boundaries (HTTP certification)

**Date:** 2026-11-30  
**Baseline merge:** `3f93ba937e908b7d659a4c1ee84cc13868adcad4` (P2A #2547)  
**Scope:** P2B.1 only — no timeout/cache/MFA policy/CI/error-contract implementation  

## Access matrix (confirmed route metadata)

| Endpoint | Controller | Class guards | Route role | Billing delegate | Tenant roles |
|----------|------------|--------------|------------|------------------|--------------|
| `GET /api/v1/admin/dashboard/operational` | `PlatformAdminController` | `RolesGuard`, `MasterAdminMfaGuard` (`MASTER_PLATFORM_SETTINGS`) | `MASTER_ADMIN` | **403** | **403** |
| `GET /api/v1/admin/dashboard` | same | same | `MASTER_ADMIN` | **403** | **403** |
| `GET /api/v1/admin/platform-health` | same | same | `MASTER_ADMIN` | **403** | **403** |
| `GET /api/v1/admin/ops/overview` | same | same | `MASTER_ADMIN` | **403** | **403** |
| `GET /api/v1/admin/billing/overview` | `BillingController` | `RolesGuard`, `PermissionsGuard`, billing MFA guards | `MASTER_ADMIN` | **403** (role gate) | **403** |

**MFA (unchanged):** `MasterAdminMfaGuard` does not require step-up on GET dashboard operational reads when MFA flags are enabled (mutations / `MASTER_AUDIT_EXPORT` reads unchanged).

## AUTH01–AUTH16 certification

| ID | Scenario | Result | Evidence |
|----|----------|--------|----------|
| AUTH01 | Unauthenticated | 401; composer not called | `master-dashboard-p2b1-operational.http-security.integration.spec.ts` |
| AUTH02 | Invalid identity payload | 401 | same |
| AUTH03 | MASTER_ADMIN | 200 | same |
| AUTH04 | MASTER_ADMIN without billing permission | 200 | same |
| AUTH05 | Billing-only delegate | 403 | same |
| AUTH06 | ORG_ADMIN membership | 403 | same |
| AUTH07 | WORKER membership | 403 | same |
| AUTH08 | DRIVER membership | 403 | same |
| AUTH09 | Customer-like USER (no org) | 403 | same |
| AUTH10 | Forged `membershipRole` / platform permission claims | 403 after `RolesGuard` fix | same + `roles.guard.ts` |
| AUTH11 | Cross-org tenant USER | 403 | same |
| AUTH12 | Permission downgrade (MA → tenant) | 403; composer not re-invoked | same |
| AUTH13 | Missing session user at auth gate | 401 | same; full JWT revocation: `UserAccessAuthorityService` + billing real-JWT specs |
| AUTH14 | MFA flags on; GET operational | 200; no step-up validation | same |
| AUTH15 | Direct API on dashboard/health/ops | 403 for tenants; 200 MA | same |
| AUTH16 | Unauthorized → composer | `getOperationalDashboard` never called | same |

## Security defect and correction

| ID | Finding | Correction |
|----|---------|------------|
| P2B1-SEC-001 | `RolesGuard` treated `membershipRole === 'MASTER_ADMIN'` as satisfying `@Roles('MASTER_ADMIN')` | **FIXED:** platform `MASTER_ADMIN` requires `user.platformRole === MASTER_ADMIN` |

## Frontend boundaries (verified, no P2B.1 code change)

- R2-16: billing-only identity does not fetch operational DTO (`operational-projection.r2.test.ts`).
- P2A session / request-generation guards unchanged (deferred cancellation: P2B.2 per OD-P2B-05).

## Owner decisions (OD-P2B-01..09)

Recorded as `PAD-DEC-016` … `PAD-DEC-024` in [`decisions/DECISION_REGISTER.md`](../decisions/DECISION_REGISTER.md). Implementation phase assignment: P2B.1 (01/06 partial cert), P2B.2 (05), P2B.3 (04), P2B.4 (07/08), P2B.5 (09), P2B.3+ (03 cache architecture).