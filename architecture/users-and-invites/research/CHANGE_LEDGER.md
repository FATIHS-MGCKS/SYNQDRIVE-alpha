# Change ledger (append-only)

| Date | Record |
|------|--------|
| 2026-12-09 | USR-P3B.4 **MERGED** PR #2554 @ `d551bda62` (certified HEAD `8ded1f6d`); P3B4C **PASS**; post-merge administrative closeout evidence `USR_P3B4_POST_MERGE_CLOSEOUT_2026-12-09.md`; ledger row `USR-P3B4-MERGED`; **NOT_DEPLOYED** |
| 2026-12-09 | USR-P3B.4C defect remediation — merge `main`; DEFECT-01 MFA HTTP PG GLOBAL grant fixture (B); DEFECT-02 governed-deletion `useSyncExternalStore` (A); evidence `USR_P3B4C_DEFECT_REMEDIATION_2026-12-09.md`; SynqDrive Code Changes/Architektur |
| 2026-12-06 | USR-P3B4 SEAL-C — C0 live stale ref (`UserDetailDrawer`), list in-flight promise ownership (`SecurityUsersTab`), stateful C0-A/B/C tests, Playwright `master-security-access-seal-c-acceptance.spec.ts`, FA crosswalk 50/50, evidence `USR_P3B4_SEAL_C_BROWSER_CERTIFICATION.md` |
| 2026-12-01 | USR-P3B.4 — Security & Access central governance UI; B01 membershipId + session operationId; USR-P3B4-OWN-01/02; evidence `USR_P3B4_FRONTEND_INTEGRATION.md` |
| 2026-12-01 | USR-P3B.3 SEAL-C C06 — corrected exact-head CI failure class (`apt` `python3-pyosmium` transient, job `142714171873`); local four-segment **369/51** @ `9cb3ccb9c`; agent CI rerun **403**; GL30 **PARTIAL** until Vehicle Detail critical gate green |
| 2026-12-01 | USR-P3B.3 certification continuation — R06 `canIssueOrganizationSession` parity in `SecurityGovernanceService`; mandatory four-segment combined validator; P3B.3 gate **8 suites / 42 tests** (+ `r01-r06-evidence`); negative harness **17** cases; GL crosswalk updated (honest partial) |
| 2026-11-30 | USR-P3B.3 — `MasterSecurityGlobalAccountLifecycleService`; deactivate/suspend/reactivate HTTP; disposable PG gate **7 suites**; opt-in `USR_P3B3_GLOBAL_ACCOUNT_PG=1`; evidence `USR_P3B3_GLOBAL_ACCOUNT_LIFECYCLE.md` |
| 2026-11-25 | USR_P0 bootstrap authority + registry `AUDIT_IN_PROGRESS` |
| 2026-11-25 | USR_P0 deep closeout — SQL fix, API/MFA/retention matrices, graph validator, R-001–R-008 |
| 2026-11-25 | Owner attestation USR-OWN-01–04 recorded (no runtime/flag/deploy authorization) |
| 2026-11-25 | USR_P0 final evidence seal — R008 P1, API 98, PG test hardening, R009–R013 |
| 2026-11-25 | USR-P1A — session audit harness F-003 + durable delivery R-002 (`MasterAdminAuditDeliveryService`, IAM outbox carrier) |
| 2026-11-25 | USR-P1A closeout — `master_admin_audit_outbox`, atomic ledger delivery, PG01–PG13 certification, IAM fail-closed |
| 2026-11-25 | USR-P1A runtime wiring — outbox scheduler, atomic revoke+intent txn, tenant audit isolation, PG01–PG13 re-executed (13/13) |
| 2026-11-25 | USR-P1A merge gate — outbox CAS recovery, authoritative immediate delivery, tenant null-safe scope filter, PG08/10/12 hardening |
| 2026-11-25 | USR-P1A operation identity — server `securityOperationId`, ON CONFLICT enqueue, ambiguous-commit + revoke-all count fixes, PGA–PGF |
| 2026-11-25 | USR-P2 — request-time access authority (`UserAccessAuthorityService`, JWT `tokenFamily`, AuthGuard binding); P1A outbox read failure must not block revoke |
| 2026-11-26 | USR-P2B closeout — admin password atomic invalidation, multi-scope idempotency, B01–B10+ADMIN PG (14 shards); gate 66/66 disposable |
| 2026-11-26 | USR-P2C — deterministic race barriers, pg IAM stack helper, 12-case P2C PG suite; semantic crosswalk P2C refresh |
| 2026-11-26 | USR-P2C targeted evidence seal — `pg_blocking_pids` lock wait proofs; semantic guard PG; RACE03 lock-hardening; crosswalk correction |
| 2026-11-26 | USR-P2D — admin password actor; atomic MFA consumption; P1A_B lost ack; D01–D10 PG matrix; refresh MFA downgrade |
| 2026-11-27 | USR-P3A — `MasterGlobalIdentityService`; `POST/PATCH admin/security/users`; legacy `admin/users` forward; MA create/profile UI; 9-locale keys |
| 2026-11-27 | USR-P3A.1 — audit operation binding + org tx atomicity; `requireNewGlobalIdentity`; profile null/validation; inventory restore to PR base; opt-in PG race/idempotency |
| 2026-11-27 | USR-P3A.1 closeout — recursive fingerprint; creation replay target semantics; invite field parity + delivery continuity; IANA timezone; pg lock-wait proof |
| 2026-11-27 | USR-P3A.2 — globalProfile read contract; create dialog + result states; profile hydration/PATCH; 9-locale keys; vitest + playwright scaffolding |
| 2026-11-28 | USR-P3A.3A first-login — `canEstablishInitialCredentialsViaInvite`; credentialless invite accept + HTTP L01–L12 disposable PG; T12/T14 without pre-auth |
| 2026-11-28 | USR-P3A.3A first-login security edge — invite provision binding columns; atomic first credential CAS; invite lifecycle fences; E01–E10 PG; gate **94/94** |
| 2026-11-28 | USR-P3A.3A credential authority — setup intents + operation-bound reset; FL-R01 live user + session authority; FL-R02 lock order; C01–C11/FLE PG; gate **102/102** |
| 2026-11-30 | P2B.1 RolesGuard — `MASTER_ADMIN` requires authoritative `platformRole`; classification `DEFENSIVE_HARDENING_AGAINST_MALFORMED_IDENTITY_CONTEXT`; evidence USR_P2B1_ROLESGUARD_MASTER_ADMIN_PLATFORM_BINDING_2026-11-30.md |
| 2026-11-28 | USR-P3A.3A credential delivery edge — CR01–CR03 post-commit reset transport + generation CAS; operation-bound confirm policy; D01–D10 PG; gate **113/113**; backend freeze |
| 2026-11-28 | USR-P3A.3B frontend seal — FR01–FR05 UI; CR-R01–R03; inventory restore; vitest F-matrix; pg **116/116** |
| 2026-11-29 | USR-P3B.1 — `MasterSecurityMembershipService`; MA Security Governance membership POST routes; B07 effective-admin global status filter; PG **5/5** opt-in |
| 2026-11-29 | USR-P3B.1 two-invariant seal — S01 privileged `tokenFamily` in-tx admission + family-only race; S02 last-admin inside `OrganizationRoleVersionService.assignRoleToMembership`; combined negative harness + evidence validator hardening; PG **85/85** |
| 2026-11-30 | USR-P3B.2 writer + runtime seal (PR #2549) — publication preview contract hash, lock-time impact revalidation, atomic role deactivation, protected HTTP + station scope proof, barrier canonical lifecycle; combined PG **260/32**, P3B.2 **56/12** |
| 2026-12-01 | P2B.2 shared auth transport cross-cut evidence (AbortSignal recovery gates; USR_P2B2_SHARED_AUTH_TRANSPORT_P2B2_CROSSCUT.md) | PR #2552 |
| 2026-12-04 | USR-P3B.4 SEAL-B2 — bounded functional UI (lifecycle presentation, membership confirm guards, effective-access read model, refresh parity); harness `seal-b2-functional-harness.integration.test.tsx`; B1 predecessor infra rerun superseded on `83c71e8f5`; evidence `USR_P3B4_SEAL_B2_EXECUTABLE_CROSSWALK.md` | PR #2554 |
| 2026-12-06 | USR-P3B.4 SEAL-B2 assertion seal — stateful harness F33–F35; query-keyed `SecurityUsersTab` refresh dedup; concurrent recovery admission in `UserDetailDrawer`; backend-faithful membership fixtures (INVITED, REMOVED absent); EA open-panel refresh test; crosswalk correction **29** executable PASS rows | PR #2554 |