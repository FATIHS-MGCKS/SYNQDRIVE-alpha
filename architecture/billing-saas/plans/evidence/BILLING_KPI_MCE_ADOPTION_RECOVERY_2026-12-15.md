# BILLING-KPI workstream — MCE adoption & #2717 recovery

**Recorded:** 2026-12-15 (Europe/Berlin)  
**Workstream:** BILLING-KPI-PR2 (#2717)  
**MCE main baseline:** `95817dc285706a1ba04e02c3a4302cf6baeb8abc` (MCE closeout #2748)

## MCE_ADOPTION

| Item | Status |
|------|--------|
| `MCE_ADOPTION` | **COMPLETE** (this PR branch) |
| Ledger on feature PR | **fragments-only** — `PROGRESS_LEDGER.md` matches `origin/main` (no body diff) |
| MOI events retained | `ledger/events/BILLING-KPI/2025-12/de7cd8e2-4a83-4c13-85e5-6cb161169ed2.json` (PR1-MERGED), `…/93578017-48d0-46bc-a35a-9a9fd70015ae.json` (PR2-OPEN) |
| Unauthorized ledger edits | Reverted — frozen snapshot HM **MERGED** rows preserved from post-MCE `main` |
| Mechanical recovery | `mechanical-conflict-recover.sh --dry-run` then `--mode all` (ledger prefix restore, locks OK, guard regen) |
| Reconcile strategy | Single **merge** `origin/main` @ `95817dc28` (no rc12+ rebase loop) |

## Prior recovery cycles (summary)

| Cycle | HEAD (stale for merge) | Outcome |
|-------|------------------------|---------|
| rc4–rc7 | `038eaac13` … `1c5a03484` | 100/100 CI; `main` advanced — no merge |
| rc10–rc11 | `d22deea8a`, `8c8c56e72` | FSD P5A timeout (`fsd3-one-shot`); out of PR2 scope |
| Blocker | `EXTERNAL_CI_FAIL` / FSD-P5A on `main` | Documented; no duplicate FSD fix in PR2 |

## CI follow-up (fragments-only)

- `moi-ledger-render (dry-run)` failed on `ec3793760` — full layer-(c) on fragments-only PR (hash mismatch expected).
- Aligned `.github/workflows/moi-ledger-render.yml` with MCE P1-U3 / `moi-ledger-validate.yml` policy: fragments-only PRs run render dry-run + `--layer-a-only`.

## Post-recovery

- Exact-head CI required on recovery merge HEAD before autonomous squash-merge #2717.
- Post-merge: MOI fragment `BILLING-KPI-PR2-MERGED` only (no `PROGRESS_LEDGER.md` on feature branch); §27 attestation on merge SHA.
- Continue admitted chain: **BILLING-KPI-PR3→PR6**.

**Admission preserved:** #2706 @ `018defb7859c3e607bbbda27c95a10c3c2f437d8`. **PR1 merged:** #2707 @ `f1adb0b5a4ef3516229e6ad02d227ee8c9ff3cc6`.