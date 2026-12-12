# Voice Assistant Platform — cross-workstream dependencies (P0)

**Isolation:** No files modified outside `voice-assistant-platform/` + registry ledger rows in P0 PR.

## Dependency matrix

| Workstream | Dependency type | Edge | Write scope in P0 |
|------------|-----------------|------|-------------------|
| **Billing & Pricebook** | Entitlement SKU | `addon.voice_agent` mapping | Read-only |
| **Billing & Pricebook** | Minute ledger | Orthogonal Stripe vs `voice-billing` | Read-only |
| **Communication Center** | Projection consumer | C4 voice adapters, C9.2 ops | Read-only |
| **Master Admin Dashboard** | Host UI | `VoiceAssistantAdminView` nav under platform-integrations | Read-only |
| **IAM / Users** | RBAC | `voice-assistant` permission keys | Read-only |
| **Organizations** | Tenant scope | Org scoping on all routes | Read-only |
| **Resend / Email** | Indirect | Document email write tools | Read-only |
| **Rental / Bookings** | Port | `VOICE_BOOKING_READ_PORT` | Read-only |
| **Rental / Customers** | MCP reads | Entity resolver | Read-only |
| **Platform infra** | Redis/BullMQ/PM2 | Webhook processor | Read-only |
| **DSRG** | Deploy | Production drift E-P0-05 | Read-only |
| **AI Platform** | Boundary | Separate module; voice MCP distinct | Read-only |

## Conflicts

| ID | Conflict | Mitigation |
|----|----------|------------|
| X-01 | Active Billing WS may touch entitlements | Voice P0 docs only; no contract edits |
| X-02 | CC owns conversation UX; Voice owns runtime | C13 boundaries documented |
| X-03 | Flat `VOICE_AI_*` docs vs module authority | P0 consolidates under `voice-assistant-platform/` |

## Active workstreams (discovery)

Cursor Projects coordinator governance **ACTIVE**; VAI P0 admitted as documentation-only with **MERGE_AUTHORIZED=NO** pending Owner review. Other autonomous streams **not interfered** (no code changes).