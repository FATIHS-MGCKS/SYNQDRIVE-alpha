# MOI Lite — Execution authorization matrix

**Until Owner admission:** `MASTER_PLAN_ADMITTED=NO` · `IMPLEMENTATION_AUTHORIZED=NO` · all implementation rows **inactive**.

**DEFAULT_DENY:** autonomous merge of MOI implementation PRs is **DENIED** unless Owner admission explicitly sets `merge_authorization=ALLOWED` for that **package** (LITE-01…04).

**Coordinator:** [`CURSOR_PROJECTS_COORDINATOR.md`](../CURSOR_PROJECTS_COORDINATOR.md) **V1.1 ACTIVE** (§17–§23).

---

## Owner-only checkpoints (never autonomous)

| Checkpoint | Typical package |
|------------|-----------------|
| GitHub App create/install (O-03, O-04) | LITE-03 |
| Secret provisioning (O-05) | LITE-03 |
| Ruleset profile activation / exclusivity (O-06, O-07, O-10) | LITE-04 |
| `allow_update_branch` (O-08) | LITE-03 |
| Kill-switch production values (O-09) | LITE-03–04 |
| Isolated live privileged enforcement experiments | LITE-03–04 |
| Governance V1.2 activation | LITE-04 |
| **MOI Normal Mode activation** | LITE-04 |
| Master plan admission (pin SHA) | Pre-LITE-01 |
| Production deploy | **Never** in MOI scope |

---

## Per-package authorization (effective after Owner admission)

| Activity | LITE-01 | LITE-02 | LITE-03 | LITE-04 |
|----------|---------|---------|---------|---------|
| Product code outside MOI paths | **NO** | **NO** | **NO** | **NO** |
| MOI workflows / scripts | YES* | YES* | YES* | YES* |
| MOI authority + evidence | YES* | YES* | YES* | YES* |
| Ledger fragments (owning WS) | YES* | YES* | YES* | YES* |
| Intent store writes (trusted) | — | YES* | YES* | YES* |
| Shadow integration (no main merge) | — | YES* | YES* | — |
| App privileged merge to `main` | **NO** | **NO** | Test only† | Owner gate |
| Ruleset mutation | **NO** | **NO** | Owner | Owner |
| Autonomous implementation PR merge | DENY‡ | DENY‡ | DENY‡ | DENY§ |
| Subagent delegation | YES* | YES* | YES* | YES* |
| Conflict recovery (Coordinator §18) | YES* | YES* | YES* | YES* |
| Independent review scheduling | YES* | YES* | YES* | YES* |
| Production deploy | **NO** | **NO** | **NO** | **NO** |

\* Only when `IMPLEMENTATION_AUTHORIZED=YES` for that package in admission record.  
† Isolated test with Owner — not production exclusive profile.  
‡ **ALLOW** only when admission record sets `merge_authorization=ALLOWED` for that package **and** exact-head CI + independent review pass.  
§ LITE-04 activation/enforcement PRs remain **DENIED** unless Owner sets an explicit exception (expected: **DENIED**).

---

## Autonomous execution after admission (summary)

| Capability | Authorized |
|------------|------------|
| Coordinator + Workers implement scoped tasks | YES |
| In-scope merge conflict recovery | YES |
| Tests + defect remediation | YES |
| Evidence generation | YES |
| Phase continuation within plan | YES |
| Automatic phase jump bypassing Owner gates | **NO** |
| Administrative GitHub changes | **NO** |
| Self-authorize governance changes | **NO** |
| Merge this master plan PR (certification) | **DENIED** (Owner merge) |
| Close / merge PR #2631 | **DENIED** |

---

## Merge authorization boundaries

| PR type | Autonomous merge |
|---------|------------------|
| This master plan (docs certification) | **DENIED** |
| LITE implementation (post-admission) | **DENIED** unless admission explicitly **ALLOWED** per package + CI + review |
| Normal Mode / ruleset / activation toggles | **DENIED** unless Owner explicit |
| Concurrent non-MOI workstreams | Unchanged — per their admitted plans |

---

## Shadow mode authorization

Between LITE-02 and LITE-04 Owner activation:

- Run moi-merge workflow in **observe / dry-run / no-privilege** configuration.
- **Do not** block Legacy Cursor merges.
- **Do not** enable App-only ruleset on `main`.

---

## Legacy Fallback authorization

Owner or automated kill-switch may trigger Legacy per MOI-OD-013. Re-entry to Normal requires Owner + recertification (LITE-04 checklist).