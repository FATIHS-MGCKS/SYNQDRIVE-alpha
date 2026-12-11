# MOI — Owner decision register (P0)

**Status:** All rows **PENDING Owner decision** — no implicit approval.

| ID | Topic | Options | Trade-offs | Recommendation |
|----|-------|---------|------------|----------------|
| **MOI-OD-001** | Central merge authority | (A) Status quo behavioral Coordinator only (B) Repository merge controller with exclusive merge job (C) Hybrid: controller for autonomous PRs, Owner-only for governance | B/C reduce RC-2; requires bypass audit and GitHub App | **(B)** with governance PR allowlist |
| **MOI-OD-002** | Native GitHub Merge Queue | (A) Pursue after plan/ruleset migration (B) Defer indefinitely (C) Org transfer + Team plan for MQ | A reduces custom code; eligibility **uncertain** on personal account | **(B)** until plan confirmed; spike only |
| **MOI-OD-003** | Integration SHA vs PR exact-HEAD | (A) Keep PR HEAD as only cert SHA (B) Add integration SHA for queue/pre-merge (C) Dual attestation required | §8 Coordinator today = (A); MQ needs (B) or (C) | **(C)** if controller/MQ adopted |
| **MOI-OD-004** | Autonomous merge via controller | (A) Deny — controller only queues, Owner merges (B) Allow when plan authorizes + all gates (C) Allow squash-only | Aligns with §9; (B) matches admitted HM/Billing matrices | **(B)** fail-closed default |
| **MOI-OD-005** | `allow_update_branch` | (A) Enable on repo (B) Keep false, agent rebases only | (A) reduces agent work; (B) preserves current discipline | **(A)** optional convenience — not sufficient alone |
| **MOI-OD-006** | Progress Ledger architecture | (A) Monolithic only (B) Event fragments + generated view (C) Branch-per-workstream ledger PRs | (B) fixes RC-1; migration cost | **(B)** |
| **MOI-OD-007** | Watchdog automation level | (A) Detect + notify only (B) Detect + open recovery PRs/rebase (C) Detect + auto-rebase without merge | (C) risk without controller | **(A)** first; **(B)** with controller |
| **MOI-OD-008** | GitHub App identity for MOI | (A) Dedicated MOI App (B) Reuse Cursor App (C) `GITHUB_TOKEN` in Actions only | Least privilege favors (A) | **(A)** |
| **MOI-OD-009** | Branch protection visibility | (A) Owner exports full ruleset + required checks audit (B) Agent granted admin read | Closes API 403 gap | **(A)** — attach to MOI-P1 admission |
| **MOI-OD-010** | Concurrent workstream target | (A) ≤5 (B) 5–10 (C) >10 | CI minutes, queue depth | **(B)** with controller + ledger fragments |
| **MOI-OD-011** | Coordinator V1.1 merge | (A) Merge #2617 before MOI-P1 (B) Fold V1.1 into MOI implementation (C) Hold V1.1 | V1.1 is behavioral; MOI is technical | **(A)** or amend V1.1 §23 to reference MOI-OD-001 |
| **MOI-OD-012** | P1 implementation admission | (A) Owner-approved MOI master plan PR (B) Ad-hoc agent | Required for any workflow/settings change | **(A)** |
| **MOI-OD-013** | Rollback / fail-closed | (A) Disable controller → Owner-only merges (B) Freeze `main` | Safety | **(A)** documented kill switch |
| **MOI-OD-014** | External service (Option C) | (A) Never (B) If B fails after spike (C) Owner-hosted VPS orchestrator | Cost + security | **(A)** unless B fails |
| **MOI-OD-015** | CI cost ceiling | (A) No change (B) Path filters + merge batching (C) Self-hosted runners | 143 runs/branch observed | **(B)** with controller batching |

## Acceptance criteria (5–10 workstreams) — draft for OD-010

- No PR remains `dirty` > **T** hours without watchdog ticket.
- At most **one** integration merge to `main` at a time (controller lease).
- Ledger append conflicts **<1 per PR** median after fragment migration.
- Exact-HEAD CI success within **1** retry after admitted rebase.
- Zero conflict-marker landings on `main` (CI grep gate).