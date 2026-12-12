# LITE-03 — Cursor wake ceiling (BLK-CURSOR-WAKE)

| Claim | Status |
|-------|--------|
| 24/7 autonomous Cloud Agent wake | **NOT SUPPORTED** |
| `cursor-subscriptions` during active agent turn | **SUPPORTED** (Coordinator pattern) |
| Scheduled `moi-reconcile.yml` (weekly) | **SUPPORTED** — detection only |
| Watchdog opens issues automatically | **NOT IMPLEMENTED** — template + artifact for Coordinator |

Watchdog outputs JSON under `evidence/attestations/watchdog/` (gitignored). Coordinator uses issue template `.github/ISSUE_TEMPLATE/moi-watchdog-reconcile.md` when action required.