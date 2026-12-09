# USR-P3B.4 SEAL-A — R10 A–L HTTP/PostgreSQL crosswalk

**Suite:** `backend/src/modules/platform-admin/usr-p3b4-http-contract.postgres.integration.spec.ts`  
**Gate binding:** `backend/scripts/test/usr-p3b3-gate-suite-manifest.json` → `p3b4_http_contract`  
**Opt-in:** `USR_P3B3_GLOBAL_ACCOUNT_PG=1` + disposable `usr_p2_*` loopback DB

| R10 | Executable test(s) | Assertion summary |
|-----|---------------------|-------------------|
| A | `R10-A — HTTP user detail returns persisted membershipId` | GET 200; exact `membershipId === memA.id` |
| B | `R10-B — multi-organization memberships expose distinct membership IDs` | Distinct org/membership isolation |
| C | `R10-C — additive membership fields preserve global account lifecycle contract` | `globalAccountStatus`, lifecycle flags, membership `role`/`status` |
| D | `R10-D — scoped grant validates…`; `unconsumed scoped-only grant denied…`; `MASTER_USER_MANAGEMENT grant cannot satisfy…`; `challenge-issued GLOBAL grant admits…` | Separate fresh grants per arm; no pre-consumption before HTTP; stale-assurance fixture; exact denial `code`/`action`; challenge `actionScope=GLOBAL`; single-use consumption |
| E–J | Session `securityOperationId` + revoke arms (`R10-E`…`R10-G`, `R10-K`…`R10-L`) | Unchanged coverage |
| MFA | `R10-MFA — HTTP MFA reset with MFA_RESET_OTHER_USER step-up…`; `R10-MFA — REVOKE grant cannot satisfy…` | HTTP `POST …/mfa/reset`; **GLOBAL** challenge grant admits dual-guard stack (same as R10-D); factors removed; `securityVersion` increment; target sessions invalidated; step-up consumption; wrong scoped grant denied |
| K | `R10-K01…K04`, `R10-K03a/b` | Cross-session/user/action/actor; K03 both directions |
| L | `R10-L — audit delivery failure…` | Delivery fault + processor recovery |

## A-R02 MFA / step-up contract (terminal)

| Evidence arm | What is proven |
|--------------|----------------|
| Service validation (A–B) | Fresh `REVOKE_OTHER_USER_SESSIONS` grant validates once; `consumedAt` set; second validation fails |
| Scoped-only HTTP (C–D) | Unconsumed scoped grant + stale JWT → 403 with `STEP_UP_EXPIRED` or `STEP_UP_REQUIRED`; no session revoke; no outbox |
| Wrong action (E) | `MASTER_USER_MANAGEMENT` grant + stale JWT → 403; no mutation |
| Challenge path (F–H) | `challengeWithTotp` issues **GLOBAL** scope; HTTP single + revoke-all 200; grant consumed; replay 403 |
| Production UI contract | `IamMfaChallengeService` issues GLOBAL; scoped-only HTTP success is **not** required policy |

**Executed (local terminal, SEAL-A):** **22/22** pass — `/opt/cursor/artifacts/r10-terminal-suite.log`  
**P3B.4C additive (MFA HTTP):** **+2** tests in same suite (`R10-MFA` arms); **24/24** expected on disposable PG gate (`USR_P3B3_GLOBAL_ACCOUNT_PG=1`).

**Canonical combined gate:**

```bash
cd backend && bash scripts/test/usr-p3a3-postgres-gate.sh --mandatory-four-segment 1
```