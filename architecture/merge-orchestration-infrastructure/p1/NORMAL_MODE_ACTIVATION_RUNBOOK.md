# MOI Normal Mode — Owner activation runbook (PREPARATION ONLY)

**Status:** **NOT ACTIVATED** — no exclusive merge authority on `main`.

Autonomous agents **must not** execute steps marked **Owner**.

## Preconditions

| Gate | Evidence |
|------|----------|
| LITE-04 certification package **MERGED** | `MOI_LITE_LITE04_CERTIFICATION_PACKAGE_*.md` |
| LITE-03 **MERGED** | #2653 |
| O-03…O-05 App + secrets | Owner setup register |
| O-06/O-07 ruleset profile | [`rulesets/profiles/profile-normal-moi-app.target.json`](../rulesets/profiles/profile-normal-moi-app.target.json) |
| O-09 kill switch vars defined | Repo `vars.MOI_MODE`, `vars.MOI_KILL_SWITCH` |
| Governance V1.2 **binding** | [`GOVERNANCE_V1_2_ACTIVATION_PREP_CHECKLIST.md`](GOVERNANCE_V1_2_ACTIVATION_PREP_CHECKLIST.md) — **Owner only** |
| Shadow parity period | Owner attestation |

## Owner sequence (high level)

1. Review LITE-04 certification evidence + independent review.
2. Complete Governance V1.2 integration and declare **binding** (not agent-autonomous).
3. Import Normal ruleset profile (O-06/O-07) — **backup O-01 export first**.
4. Set `MOI_MODE=MOI_NORMAL_MODE` and `MOI_KILL_SWITCH=0`.
5. Run isolated negative merge tests (human/bot direct merge must fail).
6. Recertify all `QUEUED` intents; cold-start controller.
7. Record activation in Owner decision register + append ledger fragment (**Owner merge**).

## Rollback (Legacy Fallback)

See [`DUAL_MODE_TRANSITION.md`](DUAL_MODE_TRANSITION.md): set `MOI_KILL_SWITCH=1`, restore Legacy ruleset profile, recertify before re-entry.

## Out of scope for agents

Production deploy, Cursor bot ruleset bypass changes (O-10), and self-authorization of this runbook.