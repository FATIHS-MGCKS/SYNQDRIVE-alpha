# MOI — Owner administrative setup register

**No mutations in P1.** Batch where safe.

| ID | Action | Purpose | Setting / permission | Phase | Security | Cost | Verify | Rollback |
|----|--------|---------|----------------------|-------|----------|------|--------|----------|
| O-01 | Export rulesets + branch protection | Close BLK-RULESET-VISIBILITY | GitHub UI → JSON export `main` | Pre-LITE-03 | Misconfiguration risk | EUR 0 | [`MOI_OWNER_EVIDENCE_O01_RULESET_2026-12-12.md`](../evidence/MOI_OWNER_EVIDENCE_O01_RULESET_2026-12-12.md) — **received** | Re-import prior export |
| O-02 | Verify GitHub plan & billing | Cost guard MOI-OD-008 | Settings → Billing; spend limits | Pre-LITE-04 runtime cert | — | EUR 0 | [`MOI_OWNER_EVIDENCE_O02_BILLING_2026-12-12.md`](../evidence/MOI_OWNER_EVIDENCE_O02_BILLING_2026-12-12.md) — **received** | N/A |
| O-03 | Create MOI GitHub App | Exclusive merge identity | Org/user App; no Admin scope | **LITE-03** (pre isolated tests) | Credential custody | EUR 0 | **COMPLETE** — slug `synqdrive-moi-merge-controller`, id **6189506**; live smoke run [**49054207901**](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/49054207901) | Delete App |
| O-04 | Install App on repo | Merge execution | Single-repo installation | **LITE-03** | Minimize repositories | EUR 0 | **COMPLETE** — installation **192233057**; `LIVE_AUTH_SUCCESS` run 49054207901 | Uninstall |
| O-05 | Store App private key | Controller auth | Environment secret `MOI_APP_PRIVATE_KEY` in **`moi-trusted-auth`** | **LITE-03** | Never in repo/chat | EUR 0 | **COMPLETE** — `LIVE_AUTH_SUCCESS` on `main` @ `2eeb0393f` ([`MOI_LITE_POST_AUTH_LIVE_CERTIFICATION_2026-12-13.md`](../evidence/MOI_LITE_POST_AUTH_LIVE_CERTIFICATION_2026-12-13.md)) | Rotate key |
| O-06 | Ruleset: App-only merge | F01 enforcement | Restrict push/merge to App | **LITE-04** Normal activation (isolated tests **LITE-03**) | Blocks human direct merge | EUR 0 | Negative merge test | Restore prior ruleset |
| O-07 | Required checks full list | Certification parity | Add `CI gate (all critical jobs)` + PG/S4 set | **LITE-04** (verify **LITE-03**) | Gate integrity | EUR 0 | Required contexts API | O-01 backup |
| O-08 | `allow_update_branch` | Base freshness | Repo settings → PRs | **LITE-03** | — | EUR 0 | UI flag | Disable |
| O-09 | Kill switch variable | Dual mode | `MOI_MODE`, `MOI_KILL_SWITCH` | **LITE-03** | Emergency stop | EUR 0 | Workflow reads var | Set LEGACY |
| O-10 | Disable Cursor bot merge on main (Normal) | MODE-EXCLUSIVITY | Ruleset bypass list review | **LITE-04** Normal only | — | EUR 0 | Bot merge fails | Legacy ruleset |

No private keys in chat.