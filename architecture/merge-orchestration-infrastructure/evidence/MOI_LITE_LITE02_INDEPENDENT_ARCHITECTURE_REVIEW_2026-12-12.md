# MOI Lite LITE-02 — independent architecture review

| Field | Result |
|-------|--------|
| Reviewer | Worker agent (LITE-02 implementation pass) |
| Date (UTC) | 2026-12-12 |
| Verdict | **PASS** (shadow scope) |

## Scope reviewed

- Intent record + event append model (`intent-lib.mjs`)
- `moi-merge-integration.yml` — `queue: max`, no `cancel-in-progress`, no merge API
- `moi-merge-admission.yml` — validate-only (no trusted repo write on dispatch)
- Shadow runner — dual SHA attestation artifact, `MOI_SHADOW_MODE` fail-closed on privileged merge
- Overflow / fairness helpers + unit tests

## Security

| Control | Assessment |
|---------|------------|
| Untrusted writer | Rejected at `validateIntentRecord` |
| Shadow-only merge | `MOI_SHADOW_MODE=0` throws; workflow env pinned to `1` |
| Privileged merge on `main` | **Not present** in workflow YAML (audit script enforces) |
| PR workflow mutation of intents | Admission does not write `records/` from dispatch |

## Gaps (explicit, LITE-03+)

- Trusted bot commit path for `intents/records` on `main` not activated
- Live `gh` integration path requires committed intent + open PR
- Native queue **runtime** FIFO proof — static audit + manual dual-dispatch probe documented

## Certification mapping

| Class | Status |
|-------|--------|
| LITE02-INTENT-DURABILITY | Unit + tabletop fixture |
| LITE02-DUAL | `shadow.json` fields |
| LITE02-FAIRNESS | `selectNextIntents` tests |
| LITE04-OVERFLOW | `reconcileOverflowIntents` (partial) |