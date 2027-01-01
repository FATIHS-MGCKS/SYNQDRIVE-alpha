# PRS-U-P7-001 — implementation evidence

| Field | Value |
|-------|-------|
| Unit | PRS-U-P7-001 |
| Branch | `cursor/prs-u-p7-001-conversion-saga-6a74` |
| Base (rebased) | `main` @ `be17db50ca3dcaf0853485a3c021ebc028bbd2ab` ([#2963](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2963) merge) |
| Owner OD | PRS-OD-007 |
| Status | **OPEN** — S-P7-004 Step 2 **complete** (no PRS `organization` writes); convert HTTP **501** until Supervisor race gate. Await fresh exact-head CI + Grok §30.7 — **do not merge** without gates. |
| Latest substance HEAD | `bf4d97b0ff07f0939a7cddaef697f0fa1801b69b` (Step 2 implementation); CI exact-head = PR branch tip |
| Producer merged | [#2963](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2963) → `main` @ `be17db50` |

## S-P7-004 Option A — boundary fix (PC-57 Step 2)

| Step | Action | Status |
|------|--------|--------|
| 1 | Organizations producer — `createWithAdmin` persists `vatId` / `legalCompanyName` / `zip` | **MERGED** [#2963](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2963) @ `be17db50` |
| 2 | Remove `applyConversionOrganizationIdentityPatch` / `prospect-conversion-org-identity-patch.ts`; identity **only** via `orgData` → `createWithAdmin`; rebase `main` | **IMPLEMENTED** (this PR HEAD) |

**Deleted:** `prospect-conversion-org-identity-patch.ts` — no `prisma.organization.update` from `prospects/**`.

## Scope summary

- **Saga steps 1–4:** initiate (`ProspectConversionAttempt` + `conversionIdempotencyKey`) → PRS-AF-004 duplicate-check via `ProspectConversionOrganizationsAdapter` → outcome routing → field-mapping hooks.
- **Outcome routing:** `MATCH_UNIQUE` → link-existing only; `MATCH_AMBIGUOUS` / `prefetchTruncated` → `BLOCKED_MANUAL` + `ENTITY_AMBIGUOUS`; `NO_MATCH` → create **only** when `organizationCreateHandoff` is supplied (tests / future P7-006); otherwise **deferred** (`PRS_CONVERSION_ADMIN_HANDOFF_DEFERRED_P7_006`).
- **Race safety (S-P7-003):** single interactive `prisma.$transaction` on the saga client with **`pg_advisory_xact_lock`** on **`prospectConversionGlobalOrgCreateLockKey()`** (global — no per-signal seed divergence) through duplicate **recheck** (`duplicateCheckInTransaction` on the tx client) and **`await createWithAdmin`** before commit. `OrganizationsService.createWithAdmin` still runs its nested org onboarding transaction on the shared pool; serialization is enforced because the **outer** transaction holds the global xact lock until `createWithAdmin` resolves.
- **Migration:** additive `prospect_conversion_attempts` only (no org unique constraint — Owner ack not requested).

### Path-complete scope (live diff @ PR HEAD — CG-V1.5)

| Tier | # | Path |
|------|---|------|
| **T0** | 1 | `backend/prisma/migrations/20270101120000_prs_p7_u001_conversion_attempt/migration.sql` |
| **T0** | 2 | `backend/prisma/schema.prisma` |
| **T0** | 3 | `backend/src/modules/prospects/conversion/prospect-conversion-field-mapping.ts` |
| **T0** | 4 | `backend/src/modules/prospects/conversion/prospect-conversion-organizations.adapter.ts` |
| **T0** | 5 | `backend/src/modules/prospects/conversion/prospect-conversion-organizations.port.ts` |
| **T0** | 6 | `backend/src/modules/prospects/conversion/prospect-conversion-routing.spec.ts` |
| **T0** | 7 | `backend/src/modules/prospects/conversion/prospect-conversion-routing.ts` |
| **T0** | 8 | `backend/src/modules/prospects/conversion/prospect-conversion-saga.service.spec.ts` |
| **T0** | 9 | `backend/src/modules/prospects/conversion/prospect-conversion-saga.service.ts` |
| **T0** | 10 | `backend/src/modules/prospects/conversion/prospect-conversion.postgres.integration.spec.ts` |
| **T0** | 11 | `backend/src/modules/prospects/conversion/prospect-conversion.types.ts` |
| **T0** | 12 | `backend/src/modules/prospects/prospects.module.ts` |
| **T0** | 13 | `backend/src/modules/prospects/prospects.service.ts` |
| **T0** | 14 | `backend/src/shared/database/pg-advisory-lock.util.ts` |
| **T0** | 15 | `backend/src/modules/prospects/conversion/prospect-conversion-duplicate-recheck.ts` |
| **T1** | 16 | `architecture/prospects/API_CONTRACT.md` |
| **T1** | 17 | `architecture/prospects/CHANGE_LEDGER.md` |
| **T1** | 18 | `architecture/prospects/CURRENT_STATE.md` |
| **T1** | 19 | `architecture/prospects/CUSTOMER_CONVERSION_CONTRACT.md` |
| **T1** | 20 | `architecture/prospects/DEPENDENCY_MATRIX.md` |
| **T1** | 21 | `architecture/prospects/FINDINGS_REGISTER.md` |
| **T1** | 22 | `architecture/prospects/PROGRESS_LEDGER.md` |
| **T1** | 23 | `architecture/prospects/REQUIREMENTS_TRACEABILITY_MATRIX.md` |
| **T1** | 24 | `architecture/prospects/evidence/P7_U001_IMPLEMENTATION_EVIDENCE.md` |
| **T2 (t56u)** | 25 | `backend/src/modules/prospects/prospects-convert-deferred.spec.ts` |

**T0** = 15 · **T1** = 9 · **T2** = 1 · **Total** = 25 (identity patch file **removed** in Step 2)

## Tests

| Command | Intent |
|---------|--------|
| `npm test -- --runInBand prospect-conversion-routing prospect-conversion-saga.service prospects-convert-deferred` | Outcome routing + saga port wiring + convert still `501` |
| `PRS_P3_ADMIN_POSTGRES_INTEGRATION=1 DATABASE_URL=…prs_p3_*… npx jest prospect-conversion.postgres.integration --runInBand` | Parallel cases + `pg_locks` grant count for global key **0** after each case (see execution log below) |

#### Disposable PostgreSQL execution (worker — OD-07, no workflow edits)

Prerequisites (loopback only):

```bash
# Example: local PostgreSQL 16 + disposable DB name prs_p3_u010_local
# Schema sync for harness (full `migrate deploy` may hit CONCURRENTLY migrations on empty DB):
export DATABASE_URL=postgresql://synqdrive:synqdrive@127.0.0.1:5432/prs_p3_u010_local?schema=public
cd backend && npx prisma db push --accept-data-loss

export PRS_P3_ADMIN_POSTGRES_INTEGRATION=1
npx jest prospect-conversion.postgres.integration --runInBand --no-coverage
```

| Run | Result |
|-----|--------|
| 2026-01-01 worker (S-P7-003 first pass) | 3/3 PASS — superseded by rr2 FAIL (flake + PENDING blind spot) |
| 2026-01-01 worker (IR-P7-001-B-001/B-002) | 6/6 × 3/3 (superseded — B-002 open on rr3) |
| 2026-01-01 worker (B-002 identity patch — superseded) | 6/6 × 4/4 with interim patch |
| 2026-01-02 worker (Step 2 post-#2963) | `/opt/cursor/artifacts/prs-p7-u001-step2-pg-stability.log` — **6/6 PASS** (unit **12/12** same session) |
| 2026-01-02 worker (Supervisor P4 PC-57 PG coverage) | `/opt/cursor/artifacts/prs-p7-u001-p4-pg-stability.log` — **9/9 PASS** (unit **12/12** same session) |

Cases covered:

1. Same `prospectId`, parallel idempotency keys → **1** `createWithAdmin` + **1** link-after-recheck.
2. Two prospects, same VAT + legal identity → **1** create + **1** link.
3. Same company: prospect **without** VAT identity vs **with** `sharedVat` (would have diverged per-seed lock keys) → **1** create + **1** link under **global** lock.
4. `afterEach` + post-`Promise.all`: `pg_locks` granted count for `prospectConversionGlobalOrgCreateLockKey()` halves == **0**.
5. Mock harness creates orgs with **`status: PENDING`**; in-tx recheck uses **`duplicateCheckForConversionInTransaction`**.
6. **`createWithAdmin` failure before create** rolls back saga txn (no `SUCCEEDED` attempt); **retry same idempotency key** → **1** org, **1** attempt, final **`SUCCEEDED`**.
7. **Real `ProspectConversionOrganizationsAdapter` + `OrganizationsService.createWithAdmin`** — parallel VAT+legal, **1** create, identity on row.
8. **Real port identity on create** — asserts **`vatId`**, **`legalCompanyName`**, **`zip`** from `orgData` (no mock-port parity test).
9. **Idempotent retry after `SUCCEEDED`** — **no second org** (`realCreates` stays **1**); attempt transitions **`SUCCEEDED` → `LINK_PENDING`** on re-run (observed).
10. **Partial failure (S-P7-004 residual)** — `createWithAdmin` **commits**, simulated later saga failure → **orphan `PENDING` org** remains; attempt **not `SUCCEEDED`** / no `organizationId`; **retry links** to orphan (**0** additional creates, **1** org by VAT). See **OPEN findings** below.

### OPEN findings — Owner (Supervisor P4 partial-failure probe)

| ID | Observation | Enablement impact |
|----|-------------|-------------------|
| **F-P7-PG-001** | `OrganizationsService.createWithAdmin` uses a **nested** Prisma transaction on the pool; if the **outer** saga `$transaction` rolls back after create succeeds, a **`PENDING` organization (and admin user) can remain orphaned** with no `SUCCEEDED` conversion attempt. | **OPEN** — compensating saga / outbox or two-phase commit not in P7-001 scope; may block production convert until Owner accepts risk or orders remediation. |
| **F-P7-PG-002** | Retry after partial failure **does not create a duplicate org** (in-tx recheck + `PENDING` supplement match → **link**). | Mitigates duplicate-org risk; orphan from F-P7-PG-001 may still exist until manual cleanup or P7-006+ finalization. |
| **F-P7-PG-003** | Re-run with same `conversionIdempotencyKey` after **`SUCCEEDED`** sets attempt to **`LINK_PENDING`** (not idempotent `SUCCEEDED`). | **OPEN** — state machine clarity for operators/automation before enablement. |

**No workaround applied in #2962** per Supervisor instruction.

### CI / opt-in gate (Supervisor S-P7-001)

| Item | Finding |
|------|---------|
| Default backend CI (`npm test`) | Spec file is **`describe.skip`** unless `PRS_P3_ADMIN_POSTGRES_INTEGRATION=1` — **does not run** in standard CI |
| Dedicated workflow | **None** in repo sets `PRS_P3_ADMIN_POSTGRES_INTEGRATION=1` (same as other PRS `prospects-*.postgres.integration.spec.ts`); workflow admission is **out of P7-001** (`backend/package.json` / workflows hard ban) |
| Supervisor race gate | Run command above on disposable `prs_p3_*` loopback DB before enabling convert HTTP |

## Remediation (Grok rr2 — `IR-P7-001-B-001` / `IR-P7-001-B-002`)

### IR-P7-001-B-001 — VAT vs legal-only PG flake

| Cause | Fix |
|-------|-----|
| VAT winner created org without website; legal-only waiter matched **legal_name** only → `MATCH_AMBIGUOUS` | Shared `website` + `domainNormalized` on both prospects; field map derives `websiteUrl` from `domainNormalized` when `prospect.website` absent |
| Mock injected `sharedVat` when org payload omitted VAT | Mock persists **only** `orgData` fields; **`status: PENDING`** |

### IR-P7-001-B-002 — PENDING invisible to AF-004 (+ dropped identity fields)

| Cause | Fix (P7-001, no `organizations/**` edits) |
|-------|---------------------------------------------|
| `createWithAdmin` → org `PENDING`; AF-004 prefetch only `ACTIVE`/`SUSPENDED` | `duplicateCheckForConversionInTransaction` — AF-004 on tx, then **`PENDING`** prefetch/classify supplement (`prospect-conversion-duplicate-recheck.ts`) |
| `buildOrganizationCreateInput` omitted identity (historical) | **#2963 merged** — producer persists fields; **Step 2 removed** interim PRS patch |
| PG harness masked port | P4: real-port identity + retries + partial-failure probe; mock retained for concurrency timing harness only |

## Remediation (Supervisor HOLD `94d32ac917334d7eba5443845d0d0648` @ `524e5bd2e`)

### S-P7-003 — connection affinity + global lock

| Finding | Fix |
|---------|-----|
| Session `pg_advisory_lock` on pooled `PrismaService` (unlock may run on a different connection) | Removed session lock from create path; **xact lock on interactive `$transaction` tx client** |
| Per-signal `prospectConversionOrgCreateLockKey(lockSeed)` divergence (VAT vs legal-only) | **`prospectConversionGlobalOrgCreateLockKey()`** for all `CREATE_NEW` recheck+create paths |
| Recheck outside pinned connection | **`duplicateCheckInTransaction(tx, …)`** on saga transaction client |
| Session unlock false not fail-closed | **`releasePgAdvisorySessionLock64`** now throws if `pg_advisory_unlock` returns false (retained for any future session-lock callers) |

## Remediation (Supervisor HOLD `e4ec83cdcbb44fba896621f7e93e54d5`)

### S-P7-001 — race safety

| Before | After |
|--------|-------|
| `pg_advisory_xact_lock` inside short `$transaction`, then **released before** `createWithAdmin` | `acquirePgAdvisorySessionLock64` → recheck → optional `createWithAdmin` → `releasePgAdvisorySessionLock64` in `finally` |
| Same-`prospectId` in-flight guard only | Lock seed from duplicate signals (e.g. VAT) serializes **different prospects** for same company |

### S-P7-002 — admin / invite scope

| Constraint | Detail |
|------------|--------|
| `OrganizationsService.createWithAdmin` | **Requires** `adminData: { name, email, password }` — creates `User` + `ORG_ADMIN` membership in one transaction (Organizations authority; prospects does not modify it) |
| P7-001 production behavior | **No** bootstrap admin from prospect email / `prospect-convert+*` / `randomUUID()` password; `executeRoutedOrganizationResolution` returns `kind: 'deferred'` until PRS-U-P7-006 invite handoff supplies admin explicitly |
| Options (Owner / P7-006 — not implemented here) | (A) MA-selected invite email separate from prospect contact; (B) org create without initial admin if Organizations adds a new API (needs Organizations producer PR); (C) link-only path when duplicate match exists |

## Hard bans attestation

| Ban | Status |
|-----|--------|
| No `backend/src/modules/organizations/**` writes | **PASS** |
| No `prisma.organization.create` in prospects module runtime | **PASS** |
| Convert HTTP production enable | **DENIED** — `501` retained |

## Owner follow-up (report only)

- Optional future **org identity unique constraint** on normalized VAT for belt-and-suspenders dedupe — not added in this PR (no Owner ack).