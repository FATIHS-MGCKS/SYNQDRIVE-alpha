# USR — RolesGuard MASTER_ADMIN platform binding (P2B.1 cross-cut)

**Date:** 2026-11-30  
**Change classification:** `DEFENSIVE_HARDENING_AGAINST_MALFORMED_IDENTITY_CONTEXT`  
**Production exploitability:** **Not confirmed** — canonical `UserAccessAuthorityService` issues `membershipRole` from Prisma `MembershipRole` (no `MASTER_ADMIN` value); `platformRole` from persisted user row.

## Change

`RolesGuard` now requires `user.platformRole === MASTER_ADMIN` for `@Roles('MASTER_ADMIN')` routes. `membershipRole` alone cannot satisfy platform Master Admin gates.

## Affected surfaces

All Nest routes decorated with `@Roles('MASTER_ADMIN')` (Platform Admin, Billing master reads, products, vehicles master endpoints, voice admin, etc.). Tenant/org routes that match `ORG_ADMIN` / `WORKER` / `DRIVER` via `membershipRole` are unchanged.

## Evidence

| Layer | Artifact |
|-------|----------|
| HTTP (fixture) | `backend/.../master-dashboard-p2b1-operational.http-security.integration.spec.ts` AUTH10 |
| HTTP (real JWT) | `backend/.../master-dashboard-p2b1-real-jwt.http-security.integration.spec.ts` JWT-R04–R10, billing reads |
| IAM downgrade/revocation | `usr-p2-access-revocation.http-security.integration.spec.ts`, `usr-p2c-semantic-guard.postgres.integration.spec.ts` E1_C06 |
| Platform Admin | `architecture/platform-admin/evidence/P2B1_AUTHORIZATION_ACCESS_BOUNDARIES_2026-11-30.md` |

## Non-claims

Does not assert a confirmed production JWT forgery path for `membershipRole: MASTER_ADMIN`. Hardens guard semantics when `request.user` carries malformed test or future non-canonical identity shapes.