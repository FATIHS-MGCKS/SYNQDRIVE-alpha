# MOI Lite Hybrid — Master Implementation Plan

| Field | Value |
|-------|-------|
| **OPERATION** | `SYNQDRIVE_MOI_LITE_MASTER_IMPLEMENTATION_PLAN` |
| **TARGET_ARCHITECTURE** | `MOI_LITE_HYBRID_A_PLUS_C` |
| **OWNER_DECISIONS** | **15/15** preserved · **MOI-AMD-001** approved |
| **PREDECESSOR** | PR [#2634](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2634) merge `c9cb000116215374c5186a9900a0b84ecf069d94` |
| **PLAN_STATUS** | **CERTIFIED_PENDING_OWNER_ADMISSION** (this document) |
| **MASTER_PLAN_ADMITTED** | **NO** |
| **IMPLEMENTATION_AUTHORIZED** | **NO** |
| **AUTONOMOUS_MERGE (this plan PR)** | **DENIED** |
| **ADDITIONAL_BUDGET** | EUR **0** one-time · EUR **0** monthly |
| **COORDINATOR_GOVERNANCE** | **V1.1 ACTIVE** until LITE-04 Normal activation binds **V1.2** ([`p1/GOVERNANCE_V1_2_PROPOSAL.md`](p1/GOVERNANCE_V1_2_PROPOSAL.md)) |

## Binding references (do not reopen)

| Document | Role |
|----------|------|
| [`p1r/MOI_LITE_HYBRID_TARGET_ARCHITECTURE.md`](p1r/MOI_LITE_HYBRID_TARGET_ARCHITECTURE.md) | Owner-approved shape |
| [`decisions/MOI_AMD_001_QUEUE_AND_INTENT.md`](decisions/MOI_AMD_001_QUEUE_AND_INTENT.md) | Queue + intent amendment |
| [`decisions/MOI_OWNER_DECISION_REGISTER.md`](decisions/MOI_OWNER_DECISION_REGISTER.md) | MOI-OD-001…015 |
| [`p1/EVENT_LEDGER_CONTRACT.md`](p1/EVENT_LEDGER_CONTRACT.md) | Ledger fragments |
| [`p1/MOI_P1_OWNER_SETUP_REGISTER.md`](p1/MOI_P1_OWNER_SETUP_REGISTER.md) | O-01…O-10 |
| [`p1r/MOI_LITE_HYBRID_REMAINING_BLOCKERS.md`](p1r/MOI_LITE_HYBRID_REMAINING_BLOCKERS.md) | Runtime blockers |
| [`MOI_LITE_ACCEPTANCE_AND_CERTIFICATION_MATRIX.md`](MOI_LITE_ACCEPTANCE_AND_CERTIFICATION_MATRIX.md) | Traceability + tests |
| [`MOI_LITE_EXECUTION_AUTHORIZATION_MATRIX.md`](MOI_LITE_EXECUTION_AUTHORIZATION_MATRIX.md) | Autonomy vs Owner |
| [`../CURSOR_PROJECTS_COORDINATOR.md`](../CURSOR_PROJECTS_COORDINATOR.md) | §17–§23 |

**Superseded for execution:** full-MOI P3–P10 path in [`p1/P2_IMPLEMENTATION_HANDOFF.md`](p1/P2_IMPLEMENTATION_HANDOFF.md) (historical only).

## Principles

`NATIVE_CAPABILITIES_FIRST` · `REUSE_BEFORE_DEVELOPMENT` · `MINIMUM_NECESSARY_CUSTOM_LOGIC` · `ZERO_ADDITIONAL_COST` · `MANDATORY_GATE_PRESERVATION` · `FAIL_CLOSED`

## Execution defaults (binding)

| Policy | Rule |
|--------|------|
| **DEFAULT_DENY** | Autonomous merge of **any** MOI implementation PR is **DENIED** until Owner admission explicitly sets `merge_authorization=ALLOWED` **per package** (LITE-01…04) in the admission record. |
| **Non-waivable blockers** | `BLK-EXCLUSIVE-MERGE`, `BLK-RULESET-ENFORCE`, `BLK-MODE-EXCLUSIVITY`, `BLK-COST-RUNTIME`, failed mandatory certification scenarios, and security negative tests **must CLOSE** before Normal Mode — **no** `ACCEPTED_RISK` bypass. |
| **Legacy ledger** | Deterministic render from immutable fragments only; **no** direct `main` commits to generated ledger tail; **no** shared manual edit hotspot (see LITE-01). |
| **Event immutability** | Recovery/rollback **never** deletes or rewrites fragment files; use compensating append-only events and re-render. |

Implementation packages remain **LITE-01, LITE-02, LITE-03, LITE-04** only — no additional phases.

## Explicit non-goals

- Custom persistent queue execution engine, lease service, standalone controller SM runtime, separate DB, external orchestration, additional VPS, paid runners, production VPS MOI runtime (MOI-OD-014).
- Reopening architecture options A/B/C or full-MOI P2 planning.
- Governance V1.2 activation, Normal Mode exclusivity, or ruleset mutation during LITE-01–02 or shadow phases.
- Autonomous GitHub admin, App install, secret creation, or production deploy.

## Dependency sequence

```text
LITE-01 ──► LITE-02 ──► shadow ──► LITE-03 ──► LITE-04 (Owner Normal activation)
```

| Package | Blocks | Delivers independent value |
|---------|--------|----------------------------|
| LITE-01 | — | Yes — ledger + CI efficiency without MOI merge authority |
| LITE-02 | LITE-01 | Shadow merge path — no exclusive ruleset |
| LITE-03 | LITE-02 shadow evidence | App + recovery — prep only until gated tests |
| LITE-04 | LITE-03 + Owner checkpoints | Certification + optional Normal Mode |

---

## LITE-01 — Existing system optimization

### Objective

Event-ledger fragments, deterministic rendering, validators, and CI efficiency so **PROGRESS_LEDGER** conflicts stop blocking parallel workstreams **before** MOI Normal Mode exists.

### Dependencies

- P1R + this plan **Owner-admitted** (implementation gate).
- Frozen ledger rows through P1R merge preserved.

### Authorized write scopes (post-admission)

| Path | Allowed |
|------|---------|
| `architecture/merge-orchestration-infrastructure/ledger/events/**` | Workstream-owned fragments only |
| `architecture/platform-reorientation/PROGRESS_LEDGER.md` | Generated tail via render pipeline only |
| `.github/workflows/moi-ledger-*.yml` | New MOI ledger workflows |
| `backend/scripts/moi/**` or `architecture/scripts/moi/**` | Render + validate scripts |
| MOI authority docs / evidence | Same PR as behavior change |

**Forbidden:** direct hand-edits below generation marker; merge authority; ruleset changes.

### Reuse

- [`EVENT_LEDGER_CONTRACT.md`](p1/EVENT_LEDGER_CONTRACT.md), [`PROGRESS_LEDGER_ARCHITECTURE_AUDIT.md`](PROGRESS_LEDGER_ARCHITECTURE_AUDIT.md)
- Existing `validate-module-registry.sh`, Master Dashboard CI matrix, path-filter patterns from [`p1/CI_EFFICIENCY_AND_RESOURCE_GOVERNANCE.md`](p1/CI_EFFICIENCY_AND_RESOURCE_GOVERNANCE.md)
- Coordinator §18 conflict recovery (behavioral until MOI mutex)

### Work packages

1. **Fragment store** — UUID `event_id`, workstream path ownership, duplicate detection.
2. **Historical migration** — one-time import of post-freeze milestones (synthetic events); no rewrite of frozen snapshots.
3. **Deterministic render** — sort `(occurred_at, workstream_id, event_id)`; emit generated section only.
4. **Validators** — CI job fails on duplicate IDs, cross-WS writes, hand-edited generated rows.
5. **Legacy + future Normal** — see **Legacy deterministic render (binding)** below. Normal (later): render included in integration candidate pre-merge (CORRECTION-007).
6. **CI efficiency** — superseded-run cancellation policy aligned with MOI-OD-015; dependency-aware re-run matrix hook (read existing selective recertification; no new hotspot files).
7. **Branch sync** — document + enforce Coordinator use of `allow_update_branch` after **O-08** (Owner, LITE-03 prep).

### Legacy deterministic render (binding)

| Rule | Detail |
|------|--------|
| Input | Append-only `ledger/events/**` fragments (workstream-scoped writes). |
| Output | Single generated region in `PROGRESS_LEDGER.md` below frozen snapshot marker. |
| Legacy Mode executor | Dedicated `moi-ledger-render` workflow on **PR head** or integration branch — **no** merge authority, **no** push to `main` except via normal admitted workstream PR merge. |
| Contention avoidance | Workstreams append **fragments** only; render job is the sole writer of the generated tail on a branch ref. |
| Determinism | Same fragment set → identical hash (`MOI_LITE_ACCEPTANCE_AND_CERTIFICATION_MATRIX.md` LITE01-LEDGER). |
| Uncertified `main` | **Forbidden** — generated tail reaches `main` only inside a certified integration merge commit (Normal) or an ordinary green PR (Legacy fragment+render path). |

### Acceptance criteria

- Validator green on `main` with ≥1 pilot workstream emitting fragments.
- Rendered ledger hash stable for fixed fragment set.
- Legacy Cursor Projects can append events without touching shared monolithic conflict zone.
- No uncertified commits to `main`.

### Mandatory tests

- Unit: ordering, duplicate rejection, schema validation.
- CI: `moi-ledger-validate` on PR touching fragments or ledger marker.
- Negative: hand-edit generated tail → CI fail.

### Independent review

Architecture review of fragment schema + frozen snapshot boundary before first merge to `main`.

### Evidence

- `evidence/LITE01_LEDGER_DETERMINISM_<date>.md` with fixture hash.
- Pilot workstream migration log.

### Autonomous execution (post-admission)

Implementation PRs, tests, defect fixes, **authorized** doc updates per [`MOI_LITE_EXECUTION_AUTHORIZATION_MATRIX.md`](MOI_LITE_EXECUTION_AUTHORIZATION_MATRIX.md).

### Owner-only

- **O-08** `allow_update_branch` (may be deferred until LITE-03; document in register).

### Failure / recovery

- **Fragments are immutable:** do not delete or rewrite event files; publish compensating events with new `event_id` and audit reference.
- Re-render from full fragment set; Coordinator §21 resumption. Fail closed if validator ambiguous.

### Merge authorization

**DEFAULT_DENY.** Autonomous merge permitted only when Owner admission record includes explicit `LITE-01` `merge_authorization=ALLOWED` plus exact-head CI and independent review.

---

## LITE-02 — Native merge orchestration

### Objective

Minimal **merge integration workflow** using GitHub Actions concurrency (`group: synqdrive-main-integration`, `queue: max`) plus **trusted persistent merge intent records** (MOI-AMD-001).

### Dependencies

- LITE-01 ledger render path (integration candidate includes ledger tail).
- Verify `queue: max` on repository tariff during implementation (**DOCUMENTED_CAPABILITY** until live proof).

### Authorized write scopes

| Path | Allowed |
|------|---------|
| `architecture/merge-orchestration-infrastructure/intents/**` | Trusted-branch / bot-writer only |
| `.github/workflows/moi-merge-integration.yml` | Central integration workflow |
| Admission scripts / workflow_dispatch contracts | Plan-scoped |
| Runbooks under `architecture/merge-orchestration-infrastructure/` | Evidence-linked |

**Forbidden:** exclusive ruleset (LITE-03); privileged merge on `main` in shadow mode; secrets in repo.

### Design (minimum)

| Concern | Mechanism |
|---------|-----------|
| Serialization | Actions concurrency group (not merge exclusivity) |
| Durability | Append-only intent JSON (or equivalent) with admission timestamp, plan SHA, PR id, expected HEAD SHAs |
| Authorization | Machine-verifiable: admitted plan SHA + Coordinator fields + non-forgeable writer identity |
| Idempotency | Intent `request_id`; merge job no-op if already merged |
| Fairness / starvation | Preserve `admitted_at`; reschedule on overflow/cancel; cap spin |
| Overflow | Reconcile when queue > native limits; never drop intent silently |
| Ordering | Dependency hints + priority field; bounded backoff |
| Integration | Build candidate ref → render ledger → run mandatory CI → dual attestation |
| Shadow mode | Full checks; **no** App merge to `main`; compare vs Legacy |

### Reuse

- Master Dashboard P2B.5 certification jobs as mandatory CI source.
- Existing deploy CI gate scripts (reference only — no production deploy).
- [`p1/DUAL_MODE_TRANSITION.md`](p1/DUAL_MODE_TRANSITION.md) (adapted for Lite).
- [`p1/INTEGRATION_CERTIFICATION_CONTRACT.md`](p1/INTEGRATION_CERTIFICATION_CONTRACT.md)

### Acceptance criteria

- Intent survives workflow cancel/overflow simulation (tabletop + CI fixture).
- Shadow run produces certification artifact without merging.
- Dual attestation records PR HEAD + integration SHA.
- Zero privileged merges in shadow.

### Mandatory tests

- Positive: happy-path shadow integration on fixture PR.
- Negative: untrusted intent path, stale HEAD, failed CI, changed integration candidate.
- Overflow/cancel recovery restores intents with original `admitted_at`.

### Independent review

Security review of intent write path and workflow permission model before enabling trusted writer.

### Evidence

- `evidence/LITE02_SHADOW_RUN_<id>.md`
- Intent durability test log

### Owner-only

None in LITE-02 (App not required yet).

### Failure / recovery

Mark intent `NEEDS_RECONCILE`; watchdog (LITE-03) picks up. Fail closed on ambiguous merge outcome.

### Merge authorization

**DEFAULT_DENY** unless admission record explicitly allows `LITE-02` implementation PR merges.

---

## LITE-03 — Security and recovery

### Objective

MOI GitHub App, credential hygiene, ruleset **profiles** (Normal vs Legacy), kill switch, minimal schedule watchdog — **without** activating exclusive Normal enforcement until LITE-04.

### Dependencies

- LITE-02 shadow evidence.
- O-01/O-02 evidence on file (no re-request unless drift).

### Owner administrative checkpoints

| ID | Action | Lite checkpoint |
|----|--------|-----------------|
| O-03 | Create MOI GitHub App | Before isolated merge experiments |
| O-04 | Install App on repo | Same |
| O-05 | Store `MOI_APP_PRIVATE_KEY` | Same |
| O-06 | Ruleset: App-only merge | **Isolated test org/repo or staged profile — not production exclusive until LITE-04** |
| O-07 | Required checks parity | Before Normal profile |
| O-08 | `allow_update_branch` | Before parallel WS migration at scale |
| O-09 | `MOI_MODE`, `MOI_KILL_SWITCH` | Before any App merge test on real repo |
| O-10 | Cursor bot merge restriction | **Only with Normal profile activation (LITE-04)** |

### Authorized write scopes

- Workflows: `moi-reconcile.yml` (schedule), read-only GitHub API from trusted runner.
- Docs: threat model deltas, [`p1/THREAT_MODEL.md`](p1/THREAT_MODEL.md) append-only evidence.
- **No** ruleset mutation autonomously.

### Watchdog (minimal)

- Detect pending intents, stalled/canceled runs, overflow signals.
- Reconcile GitHub PR/merge state vs intent store.
- Open issue / notification template — **not** duplicate Coordinator V1.1 merge conflict recovery.
- **BLK-CURSOR-WAKE:** document subscription/timer resumption; no claim of 24/7 wake.

### Acceptance criteria

- JWT mint test (O-05) without exposing key material.
- Kill switch flips workflow to Legacy path in **test** profile.
- Negative merge attempt documented in isolated enforcement test.

### Tests

- Credential never in untrusted `pull_request` workflows.
- Revocation drill (disable App) → fail closed.

### Owner-only

O-03…O-10, isolated live enforcement experiments, ruleset profile edits.

### Failure / recovery

Legacy Fallback per MOI-OD-013; fence stale App tokens; reconcile in-flight intents.

---

## LITE-04 — Integrated certification and activation

### Objective

Prove ≥10 concurrent workstream certification target, all blockers in [`MOI_LITE_HYBRID_REMAINING_BLOCKERS.md`](p1r/MOI_LITE_HYBRID_REMAINING_BLOCKERS.md), zero incremental cost, mode exclusivity, then **Owner-approved** Normal Mode activation.

### Dependencies

- LITE-03 complete + Owner O-06/O-07/O-10 for exclusive enforcement.
- **Governance V1.2** integrated and **binding** at activation boundary (MOI-OD-011).

### Certification themes

Concurrent WS · native queue · overflow · fairness · starvation · duplicate dispatch · canceled workflows · crash-after-merge · stale privilege · unauthorized merge · competing merges · HEAD drift · integration drift · failed CI · invalid review · untrusted intent · governance self-auth · merged-content equivalence · ledger determinism · runtime cost guard · mode exclusivity.

### Shadow → Normal transition

1. Shadow parity period (minimum defined in certification matrix).
2. Owner reviews certification evidence package.
3. Owner activates Normal ruleset profile + V1.2 binding.
4. Recertify; no dual authority.

### Workstream migration

- Preserve admitted plan SHAs, open PRs, Owner Decisions, valid evidence.
- Opt-in fragment ledger per workstream; no suspension of unrelated streams.
- Governance refresh per Coordinator §22 — mergeability inventory only; no reapproval of unrelated plans.

### Acceptance criteria

- All blocker IDs **CLOSED**; non-waivable blockers (see **Execution defaults**) **cannot** use `ACCEPTED_RISK`.
- Optional documentation-only gaps may be **DEFERRED** with Owner note — **not** security, exclusivity, certification, zero-cost, or mode-transition gates.
- ≥10 WS load test on free tier with backpressure (no paid runners).
- Cost guard: billing meters remain at O-02 attested limits.
- Legacy Fallback drill successful.

### Owner-only

**Final Normal Mode activation**; V1.2 activation; production ruleset enforcement.

### Merge authorization

LITE-04 certification PRs: autonomous merge only if explicit in admission — default **DENIED** for activation toggles.

---

## Legacy Fallback (MOI-OD-013)

| Mode | Merge authority | Ledger |
|------|-----------------|--------|
| **NORMAL** | Central moi-merge workflow + App + ruleset | Cert-before-merge render |
| **LEGACY** | Existing Cursor Projects + Coordinator | Deterministic `moi-ledger-render` on PR branch; fragments append-only |

**Requirements:** single active authority; reconcile in-flight; stale execution fencing; ruleset profile swap; intents preserved; audit trail; recertify before reactivation. Kill-switch variable **insufficient alone** — must prove no stale privileged workflow can merge.

---

## Zero additional cost

- GitHub Free/user public repo; Actions minutes; Cursor existing subscription; repo-native storage for intents/fragments.
- Runtime verification in LITE-04: fail closed to Legacy if spend limits or queue limits exceeded without safe backpressure.
- **No** SYNQDRIVE production VPS usage for MOI.

---

## Effort estimate (implementation, post-admission)

| Package | New workflows (approx) | Scripts (approx) | Relative size |
|---------|------------------------|------------------|---------------|
| LITE-01 | 1–2 | 2–3 | **M** |
| LITE-02 | 1 | 2–4 | **M** |
| LITE-03 | 1 schedule | 1–2 | **S** |
| LITE-04 | harness only | tests + evidence | **L** (certification time) |

**Effort reduction (55–65%)** applies to **bespoke queue/state-machine code** vs full-MOI P1 design — **not** total platform or CI time.

---

## Owner admission gate (next operation)

After Owner merge of this plan PR, separate operation:

`SYNQDRIVE_MOI_LITE_MASTER_PLAN_OWNER_ADMISSION`

- Pin **40-char** plan commit SHA.
- Set `MASTER_PLAN_ADMITTED=YES`, phase-level `IMPLEMENTATION_AUTHORIZED` per matrix.
- Explicit **per-package** `merge_authorization=ALLOWED` where autonomous implementation PR merge is intended (**DEFAULT_DENY** otherwise).

---

## Plan verification record

| Check | Result |
|-------|--------|
| Predecessor #2634 on `main` | `c9cb000116215374c5186a9900a0b84ecf069d94` |
| Predecessor PR HEAD CI | `a21742e61` — 18 checks PASS (P2B.5 run `48920603049`) |
| #2631 | Open, superseded — Owner closure pending |
| PR merge squash | PR HEAD SHA not literal `main` ancestor; merge content verified via #2634 |