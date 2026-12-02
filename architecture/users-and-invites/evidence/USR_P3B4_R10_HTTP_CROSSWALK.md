# USR-P3B.4 SEAL-A — R10 A–L HTTP/PostgreSQL crosswalk

**Suite:** `backend/src/modules/platform-admin/usr-p3b4-http-contract.postgres.integration.spec.ts`  
**Gate binding:** `backend/scripts/test/usr-p3b3-gate-suite-manifest.json` → `p3b4_http_contract`  
**Opt-in:** `USR_P3B3_GLOBAL_ACCOUNT_PG=1` + disposable `usr_p2_*` loopback DB

| R10 | Executable test(s) | Assertion summary |
|-----|---------------------|-------------------|
| A | `R10-A — HTTP user detail returns persisted membershipId` | GET 200; exact `membershipId === memA.id` |
| B | `R10-B — multi-organization memberships expose distinct membership IDs` | Distinct org/membership isolation |
| C | `R10-C — additive membership fields preserve global account lifecycle contract` | `globalAccountLifecycle` + membership shape |
| D | `R10-D — unauthenticated…`; `… non-master principals…`; `… MASTER_USER_MANAGEMENT grant cannot revoke` | 401 / 403 / no session mutation |
| E | `R10-E — client securityOperationId is persisted in session audit authority` | Outbox idempotency key from client op id |
| F | `R10-F — legacy bodyless single-session revoke succeeds`; `… revoke-all succeeds` | 200 + DB + audit |
| G | `R10-G — invalid securityOperationId rejected without session mutation` | DTO min/max; valid op accepted |
| H | `R10-H — single-session replay does not duplicate effects or audit intents` | Replay same op; one outbox; sibling intact |
| I | `R10-I — revoke-all replay does not revoke sessions issued after original operation` | Fresh session survives replay |
| J | `R10-J — independent revoke-all revokes newly issued sessions` | Distinct op B revokes fresh sessions |
| K | `R10-K — operation identity cannot be reused across different target sessions` | Cross-session reuse returns `revoked: false` |
| L | `R10-L — audit delivery failure still leaves durable intent and completed revocation` | Delivery fault; outbox + revoke |

**Command (local gate slice):**

```bash
cd backend && bash scripts/test/usr-p3b3-postgres-gate.sh
```