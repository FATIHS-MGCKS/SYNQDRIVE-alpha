# MOI — Watchdog capability & recovery matrix (F05)

| Signal | Mechanism | Class | Recovery action |
|--------|-----------|-------|-----------------|
| PR not mergeable | GitHub API `mergeable_state` | `REPOSITORY_CAPABILITY_VERIFIED` | Label `moi/needs-reconcile`; notify coordinator |
| CI failure on head | Check runs API | `REPOSITORY_CAPABILITY_VERIFIED` | Hold queue item; WS notification |
| Workstream stall | No ledger event > T | Scheduled Action | Issue + optional Cursor subscribe if session active |
| Dependency deadlock | Queue graph cycle detect | `LOCAL_FEASIBILITY_PROVEN` | Hold + Owner alert |
| Lease expiry | `lease_expires_at` | Design | Controller steals lease if token stale |
| Recovery request | Label `moi/recover` | `OWNER_CONFIGURATION_REQUIRED` | Controller re-runs reconcile |

**CURSOR_WAKE:** Persistent background coordinator **unavailable** (`BLOCKED` for 24/7 autonomous). In-session `cursor-subscriptions` **verified** for PR/CI events during active agent turn only.