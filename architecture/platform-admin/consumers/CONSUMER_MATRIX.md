# Operational status — consumer matrix (`main`)

| Consumer | Entry | Uses overall status? | Evaluation path # | Notes |
|----------|-------|---------------------|-------------------|-------|
| Master Dashboard view | `GET /admin/dashboard/operational` | yes | 2, 3 | `MasterDashboardView` |
| Sidebar badges | same via `operational-cache` | yes | 6 | fetch fail → critical |
| Platform Ops overview | `GET /admin/ops/overview` | `globalPlatformState` | 4 | imports dashboard incidents |
| Platform Ops services | `/admin/ops/services` | per-service | 4 | API row uses **workers** check |
| Vehicles operational | `getPlatformHealth()` | dimo degraded flag | 5 | catch → not degraded |
| Connectivity summary | `getPlatformSummary` | indirect | duplicate health call | |
| Platform Health UI | `/admin/platform-health` | yes | 1 | |
| Master tests | vitest fixtures | yes | 6 | encodes current semantics |

**Target:** all consume single `OperationalProjection` from Platform Ops evaluator (PAD-DEC-003).