# Users & Invites — current state (USR_P0 seal + USR-P1A delta)

**Epistemic baseline:** Repository @ `origin/main` post PR #2554 merge `d551bda62` (USR-P3B.4 **MERGED** @ certified HEAD `8ded1f6d`; P3B4C acceptance **PASS**) + concurrent billing docs/commits on `main`. Production runtime **NOT_VERIFIED** for USR-P3B.4 deploy.

**Owner policies (2026-11-25):** USR-OWN-01–04 **OWNER_APPROVED** — documented in [USR_P0_OWNER_ATTESTATION_2026-11-25.md](evidence/USR_P0_OWNER_ATTESTATION_2026-11-25.md). **Not implemented** in repository by this attestation; **no** deploy/flag/prod authorization.

## Executive verdicts (repository evidence only)

| Verdict | Status | Evidence |
|---------|--------|----------|
| Global identity | **CONFIRMED** — `User` model + Clerk-less email/password in monolith | `backend/prisma/schema.prisma` `User` |
| Membership isolation (REMOVED re-add) | **IMPLEMENTED + TESTED** (repo) | PR #2481, `iam-removed-membership` tests **pass** |
| Master Admin users UI | **IMPLEMENTED (repo)** — `SecurityAccessHub` canonical; F-001 dead shell removed (USR-P1B) | USR-P1B |
| Authorization on `/admin/security` | **IMPLEMENTED** — `MASTER_ADMIN`, `MasterAdminMfaGuard`, step-up on privileged | `security-governance.controller.ts` |
| MFA / sessions | **IMPLEMENTED** (repo) — revoke + reset with audit hooks | controller + `RefreshTokenService` |
| Platform user create via MA hub | **IMPLEMENTED (repo)** — USR-P3A `POST/PATCH /admin/security/users`; canonical `MasterGlobalIdentityService` | [USR_P3A evidence](evidence/USR_P3A_CENTRAL_IDENTITY_PROVISIONING.md) |
| Central MA org membership lifecycle | **IMPLEMENTED + TESTED (repo, P3B.1 seal)** — five HTTP ops; S01 token-family + S02 last-admin in-tx; combined gate **≥202** tests (local **204** @ seal commit); GitHub CI **pending re-cert** | [USR_P3B1 evidence](evidence/USR_P3B1_CENTRAL_MEMBERSHIP.md) |
| Central MA membership role + effective access | **IMPLEMENTED + TESTED (repo, P3B.2 seal)** — `GET/POST …/memberships/:id/role-access|role`; local PG gate **8 suites / 36** cases; RP01–RP30 **PASS**; mandatory GitHub CI **NOT_WIRED** | [USR_P3B2 evidence](evidence/USR_P3B2_CENTRAL_ROLES_AND_PERMISSIONS.md) |
| Central MA global account lifecycle | **IMPLEMENTED + TESTED (repo, merged PR #2551)** — `POST …/users/:id/deactivate|suspend|reactivate`; four-segment gate **369/51** | [USR_P3B3 evidence](evidence/USR_P3B3_GLOBAL_ACCOUNT_LIFECYCLE.md) |
| Central MA Security & Access governance UI (P3B.4) | **MERGED** (PR #2554 @ merge `d551bda62`, certified HEAD `8ded1f6d`) — B1/B2 **certified** (vitest); SEAL-C **browser certified**; SEAL-D + P3B4C **PASS** @ PR-head five-workflow CI — **NOT DEPLOYED**; registry **`AUDIT_IN_PROGRESS`** | [USR_P3B4](evidence/USR_P3B4_FRONTEND_INTEGRATION.md) · [SEAL-C](evidence/USR_P3B4_SEAL_C_BROWSER_CERTIFICATION.md) · [P3B4C acceptance](evidence/USR_P3B4C_INDEPENDENT_FINAL_ACCEPTANCE.md) · [post-merge closeout](evidence/USR_P3B4_POST_MERGE_CLOSEOUT_2026-12-09.md) |
| Invite initial credential (FL-01/FL-02) | **IMPLEMENTED + TESTED (repo, disposable PG)** — provision binding on invite row; atomic first-password CAS; preview/accept parity | USR-P3A.3A security edge (PR #2544) |
| i18n (Security & Access) | **IMPLEMENTED (repo)** — 9-locale `master.securityAccess.*` (USR-P1B); native review debt non-EN | USR-P1B |
| Session-audit HTTP security tests | **IMPLEMENTED + TESTED (repo)** — harness + real-guard HTTP specs | USR-P1A closes F-003 |
| Session audit accountability (R-002) | **IMPLEMENTED (repo)** — `MasterAdminAuditDeliveryService` | USR-P1A / USR-OWN-04 |
| Audit on billing grant/revoke | **IMPLEMENTED** — mandatory audit service | `grantMasterBillingWithMandatoryAudit` |
| Production IAM posture | **UNKNOWN** | PRODUCTION_AUDIT_STATUS=NOT_EXECUTED |

## Canonical Master Admin surface

| Route | Component | Status |
|-------|-----------|--------|
| `?view=security-access` | `SecurityAccessHub` | **ACTIVE** |
| `?view=users` | redirect → security-access | **MIGRATED** (`security-access-url.ts`) |
| Legacy `users` state in `App.tsx` | removed (USR-P1B) | **CLOSED** — backend `admin/users` routes remain (USR-P3) |

## Backend entrypoints (inventory summary)

| Prefix | Controller / module | MA scope |
|--------|---------------------|----------|
| `admin/security/*` | `SecurityGovernanceController` | Platform governance read + privileged mutations |
| `admin/users/*` | `UsersController` legacy create/update | **Forwards** to `MasterGlobalIdentityService` (USR-P3A); R-013 partial |
| `organizations/:orgId/users/*` | `users` module | Org IAM tab, invites, roles |
| `auth/*`, `account/*` | self-service | Not MA |

See [evidence/USR_P0_API_INVENTORY.md](evidence/USR_P0_API_INVENTORY.md).

## Lifecycle (actual enums — not invented)

**Global `UserStatus`:** `ACTIVE`, `INACTIVE`, `SUSPENDED`  
**`MembershipStatus`:** `INVITED`, `ACTIVE`, `SUSPENDED`, `OFFBOARDING`, `REMOVED`, `REACTIVATION_REQUIRED`  
**`OrganizationInviteStatus`:** `PENDING`, `ACCEPTED`, `EXPIRED`, `REVOKED`

Transition implementation: `backend/src/modules/users/*`, organization onboarding P4, P6B2 REMOVED isolation — detailed matrix in [evidence/USR_P0_WIRING_MATRIX.md](evidence/USR_P0_WIRING_MATRIX.md).

## Findings summary (post closeout — not a certification of zero risk)

| Severity | Open confirmed |
|----------|----------------|
| P0 | 0 |
| P1 | 0 |
| P1 | 0 (**R-008 — REMEDIATED_REPO** on PR **#2534** @ `7da011d72`; not production-verified) |
| P2 | 4+ (F-004, F-006, R-013, …) — **F-001/F-002 remediated repo USR-P1B** |

**P0 seal:** [USR_P0_FINAL_EVIDENCE_SEAL.md](evidence/USR_P0_FINAL_EVIDENCE_SEAL.md) — **not** a claim of zero security gaps.
| P3 | 1 (R-005 doc fixed) |

**Audit coverage gaps closed:** R-003, R-004, R-007, **R-002 (USR-P1A)**, **F-003 (USR-P1A)**. **Security:** **R-008 REMEDIATED_REPO** — USR-P2 on PR **#2534** accepted product HEAD **`7da011d72`**: request-time authority + E5C front-end/CI seal (**USR_P2_REPOSITORY_ACCEPTANCE=PASS** on frozen CI evidence). **NOT production-verified** — **USR-P5** release/cutover not executed.

Full register: [evidence/USR_P0_FINDINGS_REGISTER.md](evidence/USR_P0_FINDINGS_REGISTER.md).

## Test evidence (USR_P0 run)

```text
USR-P1A: security-governance-session-audit.http-security.spec 5/5 pass
USR-P1A: security-governance-session-revoke.http-security.integration.spec 7/7 pass
USR-P1A: master-admin-audit-delivery.service.spec 3/3 pass
USR-P1A PG (optional USR_P1A_SESSION_AUDIT_PG=1): master-admin-audit-delivery.postgres.integration.spec
USR-P2: user-access-authority.service.spec; usr-p2-access-revocation.http-security.integration.spec; usr-p2-access-revocation.postgres.integration.spec (opt-in USR_P2_ACCESS_REVOCATION_PG=1); usr-p2-session-concurrency.postgres.integration.spec (opt-in USR_P2_SESSION_CONCURRENCY_PG=1); refresh-token-session-concurrency.ts advisory fencing
```

## Promotion status

Registry **`AUDIT_IN_PROGRESS`** — Gate A **not** eligible (no Production read-only audit).