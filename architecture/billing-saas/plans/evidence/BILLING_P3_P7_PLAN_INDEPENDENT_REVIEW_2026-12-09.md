# Independent plan review — Billing Pricebook & Stripe P3–P7 execution plan

| Field | Value |
|-------|-------|
| Reviewed artifact | `architecture/billing-saas/plans/BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md` (candidate, SHA placeholder `__FILLED_ON_COMMIT__`, untracked in working tree at review time) |
| Reviewer role | Independent plan reviewer (did not author the plan) |
| Review date | 2026-12-09 |
| Baseline verified | `64b37875321c80af6bdd4f08f7491b64c741c1ba` resolves, is an ancestor of the review checkout (`HEAD`), commit subject `billing: P2 pricebook integrity, atomicity, and Seal-A hardening (#2566)` |
| Contracts cross-checked | `MANDATORY_ACCEPTANCE_MATRIX.md`, `IMPLEMENTATION_PHASES_P2_P7.md`, `CONTRACT_PHASE_DEPENDENCIES.md`, `P1_TARGET_ARCHITECTURE_CONTRACT.md`, `DRAFT_DELETION_AND_VERSION_ALLOCATION.md`; also (relevant sections) `COMMERCIAL_REFERENCE_INTEGRITY`, `EFFECTIVE_WINDOW_AND_SCHEDULING`, `SUBSCRIPTION_PRICE_ASSIGNMENT`, `DATABASE_HISTORICAL_INTEGRITY`, `STRIPE_*` (3), `PRICE_VERSION_LIFECYCLE_AND_COMMANDS`, `FRONTEND_AND_I18N_TARGET`, Coordinator §2.1 |
| Code spot-checks (read-only) | `billing.controller.ts` / `master-subscription.controller.ts` route + guard inventory, `pricebook-mutation-authority.service.ts` allocation sites, `pricebook-p2-phase-boundaries.contract.spec.ts`, P2 migration `20261208110000`, `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED` gate, `.github/workflows/*` |
| Product code changed by this review | None |

## VERDICT: PASS (after remediation)

**Initial review:** HOLD (six blocking findings B1–B6).

**Remediation:** Plan author applied B1–B6 edits in `BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md` (§2.1 boundary-spec rule, §2.2 P1R wording, §3 parallelism, §4 DELETE gating, §6–§10 acceptance tables, §17 appendix, Stripe TEST guard, IAM preservation, normalized-ref writers/backfill, P4 attestation gate).

The plan skeleton remains: linear P3→P4→P5→P6→P7; DELETE HTTP registered only at P4-PR3; consumer `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED` default OFF; production/Stripe LIVE/worker activation DENIED; P7 stops at `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION`; P2 baseline `64b37875321c80af6bdd4f08f7491b64c741c1ba` cited correctly.

---

## Blocking findings (with remediation)

### B1 — Mandatory-matrix coverage is incomplete and uses wildcards for the P3–P7 scope (checks 1, 4)

The matrix states "no range or wildcard satisfies another row". The plan's acceptance tables use `REF-*`, `WINDOW-CANCEL*`, `COUNTER-*`, `STRIPE-*`, `UI-*`, `RC-1…RC-7`, and `OWN-01…12`. §13 does emit one record per row at P7, but the per-phase scope never enumerates the rows. Omissions against the matrix `Phase` column:

| Matrix row | Matrix phase | Plan state |
|------------|--------------|------------|
| OWN-08 (resolver/orchestrator contract test) | P5 | **Absent** from §8 and §13 |
| S-7 (publish rollback + worker test) | P2/P5 | In §13 P5 list, **absent** from §8 acceptance table (internal inconsistency) |
| G05 | P5 | In §13, absent from §8 acceptance table |
| F04 (trigger/FK/direct SQL matrix) | P2/P3 | **Absent** from P3 acceptance and §13 |
| F07 (window suite + PR2543 7/7) | P2/P3 | **Absent** from P3 and §13 (also absent from P6 FE exit "F07 scheduling UX" in IMPLEMENTATION_PHASES) |
| F09 (static phase-dependency validator, CI) | P2–P6 | **Absent** everywhere in P3–P6 |
| HIST-TIER, HIST-PARENT | P2/P3 | **Absent** from P3 |
| WINDOW-BOUNDARIES | P2/P3 | Only `WINDOW-CANCEL*` named |
| WINDOW-CANCEL-MARKER (G02/G07) | P3 | Covered only by wildcard |
| ROLLBACK-DUPLICATE (counter step fault) | P2/P3 | **Absent** |
| COUNTER-CUTOVER (G08) | P3/release | Only wildcard `COUNTER-*`; release half not mapped |
| CONC-DELETE-REFERENCE | P3/P4 | In P3 security list; P4 acceptance omits it |
| OWN-01 / RC-7 final route-enabled evidence | P3 (+P4 activation) | Not in P4 acceptance (see B4) |
| UI-VIEWPORTS | P6 | Plan says "desktop/tablet/mobile/a11y"; matrix requires **desktop Chromium, mobile Chromium, iPhone WebKit** (no tablet row) |
| G08 per phase | P2–P6/release | Only at P7 |

**Remediation:** replace wildcard references with an explicit per-phase row list (appendix table: `caseId | authority | phase | PR | gate`) in the plan; add the omitted rows above; align §8 with §13; fix the Playwright viewport matrix to the matrix wording (tablet may be additional, not substitute).

### B2 — P4 IAM statement contradicts P1 §7 / OWN-04 and current code; new routes lack IAM/MFA scope (checks 1, 4, 8)

- Plan §7 P4 says "IAM: still MASTER_ADMIN only". `P1_TARGET_ARCHITECTURE_CONTRACT.md` §7 and `PRICE_VERSION_LIFECYCLE_AND_COMMANDS.md` define subscription price assign/schedule as `MASTER_ADMIN` **or** active `master-billing` grant with `MASTER_SUBSCRIPTION` MFA. Code (`master-subscription.controller.ts`, `@RequireMasterBilling()`) matches the contract. Implementing the plan text would silently change IAM (a restriction, but still a change that violates "preserve IAM") and would break existing delegate security specs.
- New routes introduced in P3/P4/P5 (`CancelScheduledPriceVersion`, safe DELETE, `DeactivateStripeCatalogMapping`) have no stated role/MFA binding. IAM-MFA is deferred to P7 only, so routes would merge for several phases without an HTTP security gate. The P1 contract lists delete as `MASTER_ADMIN`/`MASTER_BILLING`; cancel and deactivate are not listed in the P1 command table.

**Remediation:** correct the P4 statement to "preserve existing IAM exactly (assign/schedule: MASTER_ADMIN or master-billing, MFA MASTER_SUBSCRIPTION)"; require each new route to ship with guard/MFA declaration plus an HTTP security spec in its own PR (extend the P2 `pricebook-p2-iam-mfa.http-security` pattern); state cancel = `MASTER_ADMIN` + `MASTER_BILLING` (or record an Owner decision if different); P7 IAM-MFA remains the full matrix.

### B3 — P3 reference-integrity scope omits contract-mandated writer/backfill/archive work (checks 1, 4)

`COMMERCIAL_REFERENCE_INTEGRITY.md` and `DRAFT_DELETION_AND_VERSION_ALLOCATION.md` require items that the plan's P3 PRs/migrations do not state:

1. Existing `billing_commands` / `billing_domain_event_outbox` / delivery **writers** must create the normalized RESTRICT reference in the same transaction as the intent, and an **authoritative terminal-resolution** path must release it. The plan lists only schema ("Normalized command/outbox/delivery guard references"). Without writer changes, REF-OUTBOX-PARENT/DELIVERY/COMMAND cannot be proven end-to-end.
2. **Backfill** of normalized references for already-unresolved rows at migration time (including P2 payload-v2 publish events) is not stated.
3. **`ArchiveDraftVersion` identical reference admission** ("Both require identical reference admission") is not in P3 scope; current archive admission should be re-audited against the full reference matrix, not `usageCount`.
4. **Delete admission details:** lock order (pricebook lock → version `FOR UPDATE` → reference admission → DELETE), use of the P2 session-lock-before-BEGIN authority and 750 ms deadline, and audit `PRICE_VERSION_DRAFT_DELETED` with before-snapshot are not stated.
5. **Counter allocator sites:** two `MAX+1` sites exist in `pricebook-mutation-authority.service.ts` (CreateDraft and Duplicate paths). The plan should name every writer, `CreatePriceBook` inserting `next_version_number=1` atomically (COUNTER-NEW-BOOK), and `PRICE_VERSION_COUNTER_NOT_INITIALIZED` (no on-demand row creation).
6. **Forward-only / rollback semantics** (counter, FK tightening, cancellation marker, trigger changes: "rollback = close admission + forward fix; old MAX+1 allocators never re-admitted") are stated only generically at P7.
7. **Cancel typed error:** `SCHEDULED_PRICE_CANCELLATION_UNSAFE` (409) and "no external mapping deactivated" are not stated.

**Remediation:** add these as explicit bullets under §6 "Bounded PR decomposition" / "Database migrations" / "Security and regression cases" (P3-PR1, PR2, PR3).

### B4 — DELETE-disabled mechanism and RC-7 / RC-15 / OWN-01 phase accounting are ambiguous (checks 5, 8)

- §4 P3-PR4 says the route "returns 403/501 disabled"; §6 acceptance says "typed response". `403` collides with IAM semantics and the contract only says "disabled DELETE endpoint". The disable mechanism (unregistered vs. registered-but-hard-disabled vs. env flag) is not fixed. An env-flag disable could be armed in production by configuration without P4 evidence.
- §4 labels P3-PR4 "RC-15 partial", yet §6 exit requires "All P3 acceptance rows PASS" including RC-15, RC-7 and OWN-01. With the HTTP route disabled, API-level proof can only be service-level in P3. Full end-to-end OWN-01 / RC-7 / CONC-DELETE-REFERENCE completes only at P4-PR3. The plan does not say so, and P4 acceptance omits these rows.
- P4-PR3 "enable DELETE route after G04+RC-14 certification" is merge-time code enablement. The contract requires the route to remain hard-disabled until all guards are "deployed and proven on every mutation replica". The plan has no runtime/migration-attestation gate (e.g. startup check that RESTRICT FKs, guard triggers and normalized refs exist) and no statement that enablement is not reachable under mixed old/new replicas.
- `pricebook-p2-phase-boundaries.contract.spec.ts` (part of the 94) currently asserts no `@Delete` price-version route, no counter schema, and no `cancelled_at`. P3 must legitimately change these assertions, and P5 legitimately changes the "no `BillingStripeCatalogSyncWorker` in module" assertion. The plan says all 94 cases "must remain passing" on every phase HEAD, which is literally unsatisfiable for those boundary assertions and leaves it open whether a Coordinator will silently weaken them.

**Remediation:** (a) fix the disable contract to one mechanism: route not registered **or** registered and always returning a typed 409/501 code (e.g. `PRICE_VERSION_DELETE_NOT_ENABLED`), never configuration-armable; (b) add a P3-PR4 test that no HTTP, job or queue path reaches the delete service; (c) state that P3 proves RC-7/RC-15/OWN-01 at service + SQL level and P4-PR3 completes API-level evidence, and add those rows plus CONC-DELETE-REFERENCE to P4 acceptance; (d) add a P4-PR3 runtime attestation gate (guard/FK presence check) that fails closed; (e) add an explicit rule: P2 phase-boundary assertions may only be rewritten into the next phase's boundary assertions in the owning PR, with every other P2 case and PR2543 7/7 unchanged, and the change called out for the independent reviewer.

### B5 — P1R production-delta requirement conflicts with the production-DENIED boundary (checks 6, 7)

- §2.2: "P7 requirement: **Re-run authorized read-only P1R delta before RELEASE_READY**." §12: authorized P1R read-only production assessment is a separate Owner authorization only. §2.4 `OD-P1R-REPLAY` calls it optional ("whether ... required"). P7 deliverable 3 is only a "checklist". P7 acceptance maps `P1R-SCHEMA/CLASSIFICATION` to "Delta reassessment".
- As written, `RELEASE_READY` might require production access the plan elsewhere denies, or the Coordinator might treat it as implicitly authorized. The matrix defines P1R-SCHEMA/CLASSIFICATION as a pre-rollout gate on **migrated disposable PostgreSQL** plus authorized P1R, not production.

**Remediation:** reword §2.2 and P7 acceptance: P7 executes only disposable-PG canonical SQL + anomaly-fixture validation and publishes the production delta **checklist**. Production read-only execution is performed only after Owner authorization (`OD-P1R-REPLAY`) and is a release-gate item owned by the Owner flow, not a P7 PR exit condition. Add explicit statement that `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION` may be declared with the delta marked `PENDING_OWNER_AUTHORIZATION`.

### B6 — Stripe TEST sandbox lacks a fail-closed mode/account guard (checks 6, 7)

§8/§12 allow Stripe TEST in CI via "`STRIPE_SECRET_KEY` test mode" and "existing CI secrets". No existing workflow in `.github/workflows/` references Stripe secrets, so "existing" is unverified. Reusing the production-named variable risks a LIVE key being supplied to CI. The plan states "Stripe LIVE API: DENIED" but not the enforcement.

**Remediation:** require a dedicated test-only secret name (e.g. `STRIPE_TEST_SECRET_KEY`), a pre-flight that aborts unless the key is `sk_test_*`, rejects `sk_live_*`, and verifies authenticated account/mode matches the configured TEST target (S-9), no secret exposure on fork PRs, and the job is additive and not required on forks. State that missing secret means the sandbox rows are not PASS (matrix: skipped = not PASS), not skipped-green.

---

## Non-blocking recommendations

1. **Parallelism vs linear rule (check 3).** §1/§5 say no dependent phase starts until predecessor exit on `main`; §3 permits parallel tracks (P3-PR2 prep, P5 parity unit tests during P4, P6 i18n scaffolding during P5). Clarify: prep on unpublished branches only, no PR opened for merge, nothing counts toward exit, and rebase onto the predecessor head before review.
2. **Reuse the existing consumer gate.** P5-PR3 should reuse `BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED` (already default-off in `pricebook-mutation-authority.service.ts`) instead of introducing a second flag, and add a test that no deploy script, env template or workflow sets it to `true`.
3. **P5 F06/F08 specifics.** State explicitly: replacement of legacy `scanStaleMappings` ARCHIVED auto-disable; account-aware mapping backfill policy for historic rows with unknown account (no guessing; `NONE/UNVERIFIED`); read-model flags `INTERNAL_PUBLISHED`, `CATALOG_SYNC_READY`, `SUBSCRIPTION_STRIPE_ALIGNED`; orchestrator/lifecycle-listener fail-closed with auditable skip; new assignment requires `SYNCED` + parity + mode/account match (interaction between P4 assignment and P5 readiness).
4. **P4 specifics.** Enumerate every assignment path that must call `assertPriceVersionAssignable` (immediate, scheduled execution, any plan/fleet assignment path); name idempotency key, `lock_version`/`subscriptionRevision` monotonic ordering, `SCHEDULED_ASSIGNMENT_STALE` (command `FAILED`, no silent skip, no Stripe enqueue). Remove the odd P4 non-goal "Production feature flags for assignment", which has no contract basis.
5. **P6.** Add capability-negotiation gating for the delete UX (render only when backend advertises delete enabled) and the F07 scheduling UX row.
6. **Merge authority wording.** §1 shows "PENDING_OWNER_APPROVAL → AUTHORIZED per PR class" while §11 header column is "Autonomous merge". Consider reserving owner-merge for PRs that carry forward-only schema tightening (P3-PR1/PR2, P5-PR1) because they are irreversible per CONTRACT_PHASE_DEPENDENCIES, even though merge ≠ deploy.
7. **Governance bookkeeping.** Add per-PR `bash architecture/scripts/validate-module-registry.sh`, SynqDrive Code Changes/Architektur updates, and PROGRESS_LEDGER append to the common checklist (currently only P3 text; later phases say "Same as P3").
8. **P2 evidence anchor.** §2.1 cites 94 (70 PG + 24 contract); verified against Seal-B D04 reconciliation. Add "count may only grow; changes to the P2 boundary spec follow B4(e)".
9. **Plan metadata.** Replace `__FILLED_ON_COMMIT__` / branch info on admission; the file was untracked at review time.
10. **Pre-existing exposure note.** P2 trigger currently permits direct SQL DELETE of never-published drafts (P2 migration `20261208110000` ~L196) while commercial FKs are still SET NULL; this is a known pre-P3 state and is another reason no phase may be treated as individually deployable (already covered by §12).

---

## Per-check results

| # | Check | Result | Basis |
|---|-------|--------|-------|
| 1 | Full P1 contract coverage for P3–P7 scope | **PASS** | §17 appendix + per-phase acceptance tables (post-remediation) |
| 2 | No architectural contradictions with P2 merged baseline (`64b37875…`) | **PASS** (with note) | SHA/ancestry/94-case figures verified; no design conflict. Boundary-spec handling gap tracked in B4(e) |
| 3 | No missing phase dependencies (P3→P4→P5→P6→P7) | **PASS** (with note) | Chain and exit gates match IMPLEMENTATION_PHASES; parallelism wording needs clarification (non-blocking #1) |
| 4 | No omitted security/data-integrity requirements from matrix | **PASS** | B1–B3 remediated |
| 5 | No premature DELETE activation (disabled until P4) | **PASS** | No HTTP route P3; P4-PR3 attestation |
| 6 | No premature worker / production / Stripe LIVE activation | **PASS** | TEST secret guard + consumer flag |
| 7 | No production authorization leakage | **PASS** | P1R production leg PENDING_OWNER only |
| 8 | No weakening of P2 protections stated | **PASS** | Boundary-spec rewrite rule explicit |

## Minimal plan edits to reach PASS (paths + sections only; no product code)

All in `architecture/billing-saas/plans/BILLING_PRICEBOOK_STRIPE_P3_P7_EXECUTION_PLAN.md`:

| Finding | Section(s) to edit |
|---------|--------------------|
| B1 | §6 Acceptance criteria; §7 Acceptance criteria; §8 Acceptance criteria; §9 Acceptance criteria and Mandatory verification gates; §13 Mandatory acceptance coverage map (add explicit per-phase row appendix) |
| B2 | §7 Security and regression cases; §6/§7/§8 Security and regression cases (new-route IAM/MFA bullet) |
| B3 | §4 PR decomposition (P3-PR1/PR2/PR3 rows); §6 Database migrations; §6 Security and regression cases; §6 Phase exit conditions |
| B4 | §4 (P3-PR4 and P4-PR3 rows); §6 Acceptance criteria and Phase exit conditions; §7 Acceptance criteria, Independent review requirements and Phase exit conditions; §2.1 (boundary-spec rule) |
| B5 | §2.2; §10 Acceptance criteria and Phase exit conditions; §2.4 (`OD-P1R-REPLAY`) |
| B6 | §8 Mandatory verification gates and Security and regression cases; §12 (Stripe TEST row) |
| Non-blocking | §3 (parallelism), §8 (flag reuse, F06/F08), §7 (assignment paths), §9 (delete capability), §11, §5.2 / governance requirements |

No file other than the plan requires editing for admission. Contracts are consistent with each other for the points reviewed, apart from the cancel/deactivate route IAM gap noted in B2, which should be resolved by an Owner decision or by the plan stating the binding default.

## Re-review criteria

PASS when: B1–B6 edits are present; the per-phase explicit row appendix covers every matrix row whose `Phase` column includes P3–P7 (or "release"); the DELETE disable and activation gates are single-mechanism and non-configuration-armable; and no sentence makes a production action a precondition of a merge or P7 exit.
