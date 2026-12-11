# MOI P1 — Target architecture (repository-native merge orchestration)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_MOI_P1_TARGET_ARCHITECTURE_AND_TECHNICAL_FEASIBILITY` |
| **Phase** | P1 — design + feasibility only |
| **Implementation** | **NOT AUTHORIZED** |
| **Budget** | EUR **0** incremental (Owner decisions) |
| **Predecessor** | [#2626](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2626) @ `d9ae5b4b8a384ae88298e73ba9526a0d4bf536e1` |
| **Governance** | Coordinator **V1 + V1.1 ACTIVE** |

## 1. Purpose and scope

This document defines the **target** MOI architecture satisfying **MOI-OD-001 … MOI-OD-015** using **existing GitHub + repository-native** automation only. P1 establishes **what** would be built in P3–P9 and **which capabilities are verified vs conditional vs blocked**.

**Out of scope:** runtime controller, App install, ruleset mutation, workflow changes, production deploy.

## 2. Architecture principles (binding targets)

1. **Single merge authority** in MOI Normal Mode (technical, not behavioral-only).
2. **Dual attestation** — PR exact-HEAD + integration candidate SHA before merge execution.
3. **Durable queue + lease fencing** — repository-native with atomic compare-and-swap on state blob revisions.
4. **Event ledger** — append-only fragments; deterministic generated `PROGRESS_LEDGER.md` view.
5. **Dual mode** — Normal vs Legacy Fallback; never two active merge authorities.
6. **Fail-closed** — unsafe transition or unverifiable gate → hold / Legacy path.
7. **Zero incremental cost** — GitHub Free/public + existing Cursor entitlement; cost guard telemetry.
8. **Separation** — privileged merge App credentials never execute untrusted PR workflow code.

## 3. Logical component map

```
┌─────────────────────────────────────────────────────────────────┐
│                    Cursor Projects + Coordinator V1.1          │
│  (admitted plans, §17 liveness, §18 mergeability recovery)     │
└───────────────┬───────────────────────────────┬─────────────────┘
                │ admitted merge requests        │ notifications
                ▼                                ▼
┌───────────────────────────┐      ┌─────────────────────────────┐
│ MOI Merge Controller      │      │ MOI Watchdog (read/monitor)  │
│ (single-writer workflow)  │◄────►│ GitHub API + subscriptions   │
└───────────┬───────────────┘      └─────────────────────────────┘
            │ durable queue/state (git-backed, SHA-guarded)
            ▼
┌───────────────────────────┐      ┌─────────────────────────────┐
│ Integration & Certification│      │ Event Progress Ledger        │
│ temp branch / attestation │      │ fragments + generated view    │
└───────────┬───────────────┘      └─────────────────────────────┘
            │ merge (App token)
            ▼
┌───────────────────────────┐
│ GitHub `main` + rulesets    │
│ mandatory CI / review gates │
└───────────────────────────┘
```

| Component | Responsibility | P1 feasibility |
|-----------|----------------|----------------|
| **Admission API** (workflow dispatch / labeled PR) | Enqueue merge request with plan id, head SHA, deps | `OWNER_CONFIGURATION_REQUIRED` |
| **Queue store** | FIFO + priority hints; dependency edges | `LOCAL_FEASIBILITY_PROVEN` (locking model) |
| **Lease manager** | Single exclusive integration window | `IMPLEMENTATION_TEST_REQUIRED` on GitHub |
| **Certification engine** | HEAD + integration SHA checks, recert matrix | `LOCAL_FEASIBILITY_PROVEN` (content hash) |
| **Merge executor** | App identity; squash/merge per rules | `REPOSITORY_CAPABILITY_VERIFIED` (API exists; enforcement needs Owner setup) |
| **Ledger generator** | Normal: only in integration commit; Legacy: CI-only deterministic build | `CONDITIONAL` — see blocker register |
| **Watchdog** | Detect stalls; request recovery; no direct merges | `CURSOR_WAKE` partial — see F05 |
| **Mode controller** | Kill switch; Legacy restores Coordinator merges | `DESIGN_COMPLETE` |

## 4. Exclusive merge authority (F01)

**Target pattern:** GitHub **ruleset** on `main` requiring:

- Required status checks (full set per Owner export — incl. `CI gate (all critical jobs)` where applicable).
- **Restrict who can push/merge** to the dedicated **MOI GitHub App** only (Owner-configured).

**Direct merge prevention:** `cursor[bot]`, Owner, and `GITHUB_TOKEN` from PR workflows **must not** satisfy merge permission on `main` in Normal Mode.

| Class | Finding |
|-------|---------|
| `REPOSITORY_CAPABILITY_VERIFIED` | Rulesets API active (`main-required-checks` id `24107763`); merge strategies enabled |
| `OWNER_CONFIGURATION_REQUIRED` | Expand ruleset checks; designate App as sole merger; export full config |
| `IMPLEMENTATION_TEST_REQUIRED` | Negative test: unauthorized actor merge attempt **rejected** |
| `DOCUMENTED_CAPABILITY` | Native Merge Queue — **not** default path (personal account; no `merge_group`) |

Native **Merge Queue (Option A)** remains **deferred** per MOI-OD-002 unless Owner separately approves plan upgrade.

## 5. Durable state (F02)

**Selected approach (ADR-P1-002):** canonical state under  
`architecture/merge-orchestration-infrastructure/state/` (git-tracked):

- `queue.jsonl` — append-only enqueue records (immutable events).
- `controller.json` — single-writer lease + generation counter (optimistic `state_revision`).
- `evidence-index.json` — pointers to certification artifacts.

**Atomicity:** merge controller workflow job holds **sole write lease**; updates use **read revision → write → push** with retry on rejection. **Not** the same as GitHub Actions `concurrency:` alone (documented non-durable for FIFO).

| Property | P1 status |
|----------|-----------|
| FIFO ordering | `LOCAL_FEASIBILITY_PROVEN` via ordered jsonl |
| Lease fencing | `LOCAL_FEASIBILITY_PROVEN` (token + expiry in controller.json) |
| Crash recovery | `IMPLEMENTATION_TEST_REQUIRED` — stale lease reaper in controller |
| Race safety | `IMPLEMENTATION_TEST_REQUIRED` on live concurrent pushes |

## 6. Integration & certification (F03)

See [`INTEGRATION_CERTIFICATION_CONTRACT.md`](INTEGRATION_CERTIFICATION_CONTRACT.md).

- **PR-HEAD attestation:** required checks + review + mergeable `clean` on **exact** `head_sha`.
- **Integration candidate:** branch `moi/integration/{integration_sha}` or GitHub **compare** tree hash `base..head`.
- **Equivalence:** post-merge `merge_commit_sha` tree must match certified integration tree (`git diff-tree` / compare API).
- **HEAD freeze:** certification lock field in queue record; recovery updates only via controller.
- **Selective recert matrix:** file-driven allowlist of paths → required re-run gates (P1 schema only).

## 7. Event ledger (F04)

See [`EVENT_LEDGER_CONTRACT.md`](EVENT_LEDGER_CONTRACT.md).

**Normal Mode:** only merge controller commit may update generated `PROGRESS_LEDGER.md` tail in integration window; workstreams write **only** `ledger/events/{workstream_id}/*.jsonl`.

**Legacy Fallback:** workstreams continue appending events; generated view rebuilt by **deterministic** `npm run moi:ledger:render` (future script) in CI — **no** central merge; manual merge of generated view **disallowed** by validator.

## 8. Watchdog (F05)

See [`WATCHDOG_RECOVERY_MATRIX.md`](WATCHDOG_RECOVERY_MATRIX.md).

- **Verified:** GitHub webhooks/polling via Actions schedule; Cursor **PR/CI subscriptions** while agent session active.
- **Not proven:** persistent Cloud Agent wake without user/event (classify `BLOCKED` for autonomous 24/7).

## 9. Capacity & CI efficiency (F06)

- Design **≥10 concurrent admitted workstreams** with **one** exclusive final integration at a time (MOI-OD-010).
- Backpressure: queue depth thresholds delay admission; CI governance cancels **only** superseded runs per MOI-OD-015.
- Baseline: use P0 quantification; P8 sets measurable reduction targets — **no** gate weakening.

## 10. Security & App (F07)

See [`GITHUB_APP_PERMISSION_MATRIX.md`](GITHUB_APP_PERMISSION_MATRIX.md) and [`THREAT_MODEL.md`](THREAT_MODEL.md).

## 11. Dual mode (F08)

See [`DUAL_MODE_TRANSITION.md`](DUAL_MODE_TRANSITION.md).

## 12. Zero cost (F09)

See feasibility register — **CONDITIONAL**: feasible on free tier with strict quotas; **fail-closed** to Legacy if quotas exceeded.

## 13. Governance V1.2 (F10)

See [`GOVERNANCE_V1_2_PROPOSAL.md`](GOVERNANCE_V1_2_PROPOSAL.md) — **proposed**, not activated in P1.

## 14. P1 document index

| Document | Role |
|----------|------|
| [`MOI_P1_BLOCKER_RESOLUTION_REGISTER.md`](MOI_P1_BLOCKER_RESOLUTION_REGISTER.md) | Seven blockers |
| [`MOI_P1_OWNER_SETUP_REGISTER.md`](MOI_P1_OWNER_SETUP_REGISTER.md) | Owner admin prerequisites |
| [`MOI_P1_REQUIREMENTS_TRACEABILITY_MATRIX.md`](MOI_P1_REQUIREMENTS_TRACEABILITY_MATRIX.md) | OD + RC coverage |
| [`MOI_P1_FEASIBILITY_EVIDENCE_REGISTER.md`](MOI_P1_FEASIBILITY_EVIDENCE_REGISTER.md) | F01–F10 evidence classes |
| [`MERGE_CONTROLLER_STATE_MACHINE.md`](MERGE_CONTROLLER_STATE_MACHINE.md) | Controller states |
| [`QUEUE_LEASE_MODEL.md`](QUEUE_LEASE_MODEL.md) | Data model |
| [`P2_IMPLEMENTATION_HANDOFF.md`](P2_IMPLEMENTATION_HANDOFF.md) | Next phase inputs |
| [`../decisions/ADR-P1-001-exclusive-merge-via-app-ruleset.md`](../decisions/ADR-P1-001-exclusive-merge-via-app-ruleset.md) | ADR |
| [`../decisions/ADR-P1-002-durable-state-git-backbone.md`](../decisions/ADR-P1-002-durable-state-git-backbone.md) | ADR |
| [`../decisions/ADR-P1-003-ledger-event-fragments.md`](../decisions/ADR-P1-003-ledger-event-fragments.md) | ADR |