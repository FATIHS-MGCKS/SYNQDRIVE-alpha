# P2B.1 — Authorization access boundaries (HTTP certification)

**Date:** 2026-11-30  
**Baseline merge:** `3f93ba937e908b7d659a4c1ee84cc13868adcad4` (P2A #2547)  
**Scope:** P2B.1 only — no timeout/cache/MFA policy/CI/error-contract implementation  
**Seal:** real-JWT + fixture harness + billing reads (2026-11-30)

## Access matrix (confirmed route metadata)

| Endpoint | Controller | Class guards | Route role | Billing delegate | Tenant roles |
|----------|------------|--------------|------------|------------------|--------------|
| `GET /api/v1/admin/dashboard/operational` | `PlatformAdminController` | `RolesGuard`, `MasterAdminMfaGuard` (`MASTER_PLATFORM_SETTINGS`) | `MASTER_ADMIN` | **403** | **403** |
| `GET /api/v1/admin/dashboard` | same | same | `MASTER_ADMIN` | **403** | **403** |
| `GET /api/v1/admin/platform-health` | same | same | `MASTER_ADMIN` | **403** | **403** |
| `GET /api/v1/admin/ops/overview` | same | same | `MASTER_ADMIN` | **403** | **403** |
| `GET /api/v1/admin/billing/overview` | `BillingController` | `RolesGuard`, `PermissionsGuard`, billing MFA guards | `MASTER_ADMIN` | **403** (role gate) | **403** |
| `GET /api/v1/admin/billing/overview/operational` | same | same | `MASTER_ADMIN` | **403** | **403** |

**MFA (unchanged):** `MasterAdminMfaGuard` does not require step-up on GET dashboard operational reads when MFA flags are enabled (mutations / `MASTER_AUDIT_EXPORT` reads unchanged).

## AUTH01–AUTH16 + real JWT traceability

| ID | Scenario | Fixture harness | Real JWT (`AuthGuard` + authority) |
|----|----------|-----------------|-----------------------------------|
| AUTH01 | Unauthenticated | **PASS** | **PASS** (JWT-R01) |
| AUTH02 | Invalid/expired identity | **PARTIAL** (invalid JSON only) | **PASS** invalid sig (R02), expired (R03) |
| AUTH03 | MASTER_ADMIN | **PASS** | **PASS** (JWT-R06) |
| AUTH04 | MA without billing permission | **PASS** | covered by R06 (permissions orthogonal) |
| AUTH05 | Billing delegate | **PASS** | **PASS** (JWT-R07) |
| AUTH06–09 | Tenant roles | **PASS** | **PASS** worker (JWT-R08); org/customer via fixture |
| AUTH10 | Forged claims | **PASS** membershipRole | **PASS** platformRole/permissions JWT-R04–R05 |
| AUTH11 | Cross-org tenant | **PASS** | same as tenant denial |
| AUTH12 | Permission downgrade | **PARTIAL** (two fixtures) | **PASS** same principal R09 |
| AUTH13 | Session revocation | **PARTIAL** (no user) | **PASS** R10 + USR-P2 HTTP04 |
| AUTH14 | MFA unchanged on GET | **PASS** | no MFA flag changes in PR |
| AUTH15 | Multi-route API | **PASS** | operational + billing reads |
| AUTH16 | Composer not invoked | **PASS** | **PASS** all deny cases |

**Fixture file:** `master-dashboard-p2b1-operational.http-security.integration.spec.ts`  
**Real JWT file:** `master-dashboard-p2b1-real-jwt.http-security.integration.spec.ts`

## Billing HTTP (real JWT)

| Route | MA | Delegate |
|-------|-----|----------|
| `GET /api/v1/admin/billing/overview` | 200 | 403 |
| `GET /api/v1/admin/billing/overview/operational` | 200 | 403 |

## RolesGuard (shared IAM)

**Classification:** `DEFENSIVE_HARDENING_AGAINST_MALFORMED_IDENTITY_CONTEXT` — see [`USR_P2B1_ROLESGUARD_MASTER_ADMIN_PLATFORM_BINDING_2026-11-30.md`](../../users-and-invites/evidence/USR_P2B1_ROLESGUARD_MASTER_ADMIN_PLATFORM_BINDING_2026-11-30.md). **Not** a confirmed production exploit claim.

| ID | Finding | Correction |
|----|---------|------------|
| P2B1-SEC-001 | `RolesGuard` treated `membershipRole === 'MASTER_ADMIN'` as satisfying `@Roles('MASTER_ADMIN')` | **FIXED:** platform `MASTER_ADMIN` requires `user.platformRole === MASTER_ADMIN` |

## Frontend boundaries (verified, no P2B.1 code change)

- R2-16: billing-only identity does not fetch operational DTO (`operational-projection.r2.test.ts`).
- P2A session / request-generation guards unchanged (deferred cancellation: P2B.2 per OD-P2B-05).

## Owner decisions (OD-P2B-01..09)

Recorded as `PAD-DEC-016` … `PAD-DEC-024` in [`decisions/DECISION_REGISTER.md`](../decisions/DECISION_REGISTER.md). Implementation phase assignment: P2B.1 (01/06 partial cert), P2B.2 (05), P2B.3 (04), P2B.4 (07/08), P2B.5 (09), P2B.3+ (03 cache architecture).