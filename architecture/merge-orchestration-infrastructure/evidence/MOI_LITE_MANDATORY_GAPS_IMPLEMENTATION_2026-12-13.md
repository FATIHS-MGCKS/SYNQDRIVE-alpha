# MOI Lite — mandatory gaps implementation (A–D)

| Field | Value |
|-------|-------|
| Operation | `SYNQDRIVE_MOI_LITE_FINAL_MANDATORY_IMPLEMENTATION_COMPLETION` |
| Predecessor | [#2677](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2677) @ `158b48450d84fd3b1dcda997a838c97e05b5cf53` |
| Live shadow | **Accepted** — no repeat dispatch required |

## GAP-A — Integration candidate CI

| Item | Implementation |
|------|----------------|
| Exact SHA certification | `integration-candidate-certify.mjs` — ledger validate at commit, sha256 bind, `moi-security-validate` |
| Workflow | `moi-integration-candidate-certify.yml` (workflow_dispatch on `main`) |
| Inline shadow path | `merge-integration-run.mjs` + dedicated workflow step name **`MOI integration candidate certification`** |
| HEAD path-filter gap | `certification-gate.mjs` — `MOI_PATH_FILTERED_CERTIFIED` when Master Dashboard gate + S4A green, no failed checks |
| Block stale | `MOI_BLOCK_UNCERTIFIED_CANDIDATE=1` on integration workflow; `assertIntegrationCandidateCertified` |

## GAP-B — Durable intent persistence

| Item | Implementation |
|------|----------------|
| Git-backed records/events | `intent-git-persist.mjs` — trusted writer + `main` ref only; tamper-detect on record hash |
| Integration workflow | Persist record before shadow; persist events after `SHADOW_ATTESTED` |
| Crash recovery | `intent-crash-recovery.mjs` + `watchdog-reconcile.mjs` (`MOI_WATCHDOG_PERSIST=1`) |
| Reconcile workflow | `contents: write` on `main` for recovery event persistence |

## GAP-C — Live concurrent queue

| Item | Implementation |
|------|----------------|
| Hosted workflow | `moi-live-queue-certify.yml` — 12 matrix jobs, `synqdrive-main-integration` + `queue: max` |
| Aggregator | `live-queue-certify.mjs` — serial completion evidence |
| **Live run evidence** | Dispatch on `main` after merge (workflow not on `main` until this PR lands) |

## GAP-D — Merge integrity

| Item | Status |
|------|--------|
| Privileged merge | **Fail-closed** — unchanged (`MOI_PRIVILEGED_MERGE_EXECUTION=0`) |
| Tree equivalence | `privileged-merge-execute.mjs` + inline certify |
| Credential isolation | `workflow-credential-audit.mjs` — no App key on PR workflows |
| Integration `contents: write` | Scoped to trusted `main` workflows; persist script limits paths to `intents/` |

## Owner-only (unchanged)

O-06…O-10 ruleset enforcement, Normal Mode, V1.2 — not activated by this change set.