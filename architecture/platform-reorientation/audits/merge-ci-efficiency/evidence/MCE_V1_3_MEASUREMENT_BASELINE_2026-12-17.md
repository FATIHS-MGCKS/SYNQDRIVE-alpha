# MCE V1.3 — Measurement baseline (reference PR)

**Captured:** 2026-12-17 (UTC) · **Purpose:** early conflict detection validation fixture (not a merge target for this PR).

| Field | PR [#2778](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2778) |
|-------|------------------------------------------------------------------------|
| Title | feat(hm): P4-A telemetry mapping contracts (implementation) |
| Branch | `cursor/hm-p4a-implementation-29cb` |
| Head SHA | `4135773579b0a251f4427b6ebc52681ddc638555` |
| Base SHA (at capture) | `210d37dde944a79a5fc106ad01e24096439efaf1` |
| `mergeable` | `false` |
| `mergeable_state` | `dirty` |
| Expected V1.3 class | `VERIFIED_CONFLICT` when GitHub fields supplied |

## Intended effect

Preflight / monitor classifies this PR as conflict **before** relying on long-running CI on an unmergeable HEAD. Post-V1.3 coordinators should recover or rebase in admitted scope instead of waiting for red merge gates.

## Non-goals

- No changes to #2778 branch in this workstream  
- No GitHub repo settings changes  
- No new Actions workflows