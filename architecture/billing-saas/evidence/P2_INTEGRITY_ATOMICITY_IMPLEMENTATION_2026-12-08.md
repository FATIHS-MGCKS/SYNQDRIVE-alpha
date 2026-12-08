# P2 — Pricebook integrity and atomicity implementation

| Field | Value |
|-------|-------|
| Domain owner | Core — Billing (SynqDrive SaaS) |
| Contract base | P1 merged by [#2563](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2563) @ `3a50a3a09cdd4ad5efe3afbd9e283de40c327bb0` |
| Registry coverage | `AUDIT_IN_PROGRESS` (unchanged) |
| Scope | P2 backend development only |
| Deployment | **NOT AUTHORIZED / NOT PERFORMED** |
| Production rollout | **BLOCKED** |

## Why this shape

Prisma interactive transactions cannot prove that a session-level advisory lock acquired
outside the transaction and the subsequent transaction use the same physical PostgreSQL
session. P2 therefore introduces one explicit `pg.PoolClient` mutation authority:

1. check out one client;
2. poll `pg_try_advisory_lock(hashtext(rawPriceBookId))` before `BEGIN`;
3. begin a fresh Serializable transaction on that same client;
4. perform every authoritative read, row lock, validation, mutation, audit and outbox insert
   using that client;
5. retry the complete transaction (not individual statements) on `40001`, `40P01`, or
   `P2034`, retaining the session lock;
6. prove `pg_backend_pid()` equality for lock and transaction;
7. unlock in `finally`, discarding the connection when unlock cannot be proven.

The shared monotonic budget is 750 ms with at most three total transaction attempts.

## Implementation inventory

| Surface | Implementation |
|---------|----------------|
| Session authority | `PricebookMutationAuthorityService` |
| Composite save | `PUT /admin/billing/price-versions/:id/draft` |
| Optimistic revision | `billing_price_versions.lock_version` |
| Legacy adapters | PATCH metadata and PUT tiers require explicit `lockVersion`, use same authority |
| Duplicate | `POST .../:id/duplicate`; source ever-published; new DRAFT, revision 0 |
| Draft creation | locked `MAX(version_number)+1` (P2 only; P3 counter remains pending) |
| Publish | in-lock re-read/validation, request→stored→now effective-date precedence |
| Scheduling | OD-SCHED-01; one future; immediate bridge `[now,F)` preserves future successor |
| History protection | v3 version/tier/parent and deferred effective-window PostgreSQL triggers |
| Publish fact | payload v2 in the same transaction; DB-validated immutable target union; env-only Stripe identity fails closed |
| Consumer isolation | no delivery row for payload-v2 in P2; v1 consumers claim delivery rows only |
| Permanent gate | existing `pricebook-publish-postgres-ci.yml`, no parallel authority |

## Migration inventory

New forward migration:

`20261208110000_billing_pricebook_p2_integrity_atomicity`

- fail-closed anomaly preflight;
- adds non-null `lock_version` default 0;
- adds nonnegative revision and payload-v2 target-union checks;
- replaces published-version and published-tier guards with ever-published v3 guards;
- adds parent pricebook commercial-identity guard;
- adds deferred final-state effective-window/OD-SCHED-01 guard;
- contains no repair, deletion, reference-FK tightening, cancellation marker, or P3 counter.

After this migration is admitted, rollback is forward-fix only: an older mutator does not
understand `lock_version`, payload-v2 facts, or the v3 allowlist and must not be restarted.

Schema validation query:

`P2_P1R_SCHEMA_VALIDATION_QUERIES_2026-12-08.sql`

It composes the canonical Q01–Q09-S baseline and adds P2 lock/trigger/payload-v2 checks.

## P1R baseline retained

See
[`P1R_PRODUCTION_RISK_SANITIZED_2026-12-08.md`](P1R_PRODUCTION_RISK_SANITIZED_2026-12-08.md).
The confirmed multi-tier/flat Stripe mismatch and dead-letter findings are not repaired,
replayed, disabled, or otherwise mutated in P2.

## Acceptance traceability

| Case / authority | P2 implementation/evidence | Status |
|------------------|----------------------------|--------|
| RC-2, OWN-11, F02 — composite SaveDraft | PG metadata+tier+revision+audit atomicity; tier and audit fault rollback | IMPLEMENTED / PG gate |
| RC-5 — label/date/tier validation | DTO + mutation authority validation | IMPLEMENTED |
| RC-6 — effective date | explicit request → stored date → publication instant PG cases | IMPLEMENTED |
| RC-8 — publish/save ordering | paused in-transaction PG interleavings in both orders; fresh authoritative result | IMPLEMENTED / PG gate |
| RC-9/RC-11 — typed conflicts | real `23506`/`23505` translator cases and deterministic double-publish loser | IMPLEMENTED / PG gate |
| RC-10 — locked P2 allocation | concurrent draft creation PG case; P3 monotonic counter pending | IMPLEMENTED_P2_BOUNDARY |
| RC-12 — all draft paths | create/save/legacy/duplicate/archive/publish use one authority; duplicate tier/audit fault rollback | IMPLEMENTED / PG gate |
| RC-13, OWN-05, F04 — history | ACTIVE/ARCHIVED version fields and delete; tier insert/update/delete/reparent; parent identity/delete direct-SQL rejection | IMPLEMENTED / PG gate |
| S-7, OWN-09, F03 — publish outbox | same-client transaction; outbox fault rollback | IMPLEMENTED |
| OWN-10 — no subscription migration | PG assignment preservation case | IMPLEMENTED |
| F01, G01 — lock/fresh snapshot | old xact-lock stale-snapshot reproduction; new pre-BEGIN raw-key lock; backend PID/fresh-read proof | IMPLEMENTED / PG gate |
| G03 — retry/deadline | `40001`/`40P01`/`P2034` full restart; three-attempt exhaustion; held-lock and statement deadlines | IMPLEMENTED / PG gate |
| F07, G02, OD-SCHED-01 | future conflict + immediate bridge + original PR2543 7 cases | IMPLEMENTED / PG gate |
| G08 — worker/API compatibility | missing revision 428; DB payload-v2 admission check; no v1 delivery; static phase-boundary gate | IMPLEMENTED; rollout blocked |
| IAM/MFA | HTTP MASTER_ADMIN allow; duplicate route admission; delegate/unauth/revoked-or-missing MFA negative matrix | IMPLEMENTED / Jest |

## Local validation

- Disposable PostgreSQL full migration + canonical/versioned P1R query suites: **PASS**.
- Existing PR2543 behavior cases plus P2 PostgreSQL, controller, IAM/MFA and phase-boundary
  certification: **58/58 PASS**.
- Bounded Billing TypeScript check: **PASS**.
- Exact remote-head GitHub CI remains a separate required gate and is not inferred from
  these local results.

## Pending cross-phase gates (not claimed)

| Phase | Explicitly pending |
|-------|--------------------|
| P3 | monotonic counter, draft DELETE, cancellation marker/command, commercial FK tightening |
| P4 | subscription reassignment/reference admission and schedule execution |
| P5 | Stripe tier parity, account-aware mappings, payload-v2 consumer/provider dispatch |
| P6 | compatible frontend one-call SaveDraft and nine-locale UI |
| P7 | legacy endpoint removal and final machine traceability |
| Release | gateway 503 barrier, full old-mutator outage/drain, exact capability bundle |

## Production rollout blockers

1. Current frontend does not send the mandatory revision contract.
2. Mixed old/new mutators are incompatible; first rollout requires a full externally
   enforced mutation outage and process drain.
3. Payload-v2 consumer remains OFF and has no delivery in P2.
4. P1R remains `EXPOSURE_FOUND`; P3/P4/P5 gates remain open.
5. P2 merge, if owner-approved later, does not authorize deploy or migration.
