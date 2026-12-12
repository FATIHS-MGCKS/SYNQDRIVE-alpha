# VAI P2 — MCP and Tool Gateway plan

**MCP_BUSINESS_TOOL_PLAN_COMPLETE=YES**

## Boundary

- HTTP JSON-RPC: `api/v1/mcp/voice/:orgId` (`voice-mcp-gateway`).
- Feature flag: `VOICE_AI_MCP_GATEWAY_ENABLED` default false until certified (**F-01**).

## Tool catalog (plan)

| Tool id | Domain | Risk | Phase | Port / service |
|---------|--------|------|-------|----------------|
| `booking_read` | Rental | Low | F-02 | `VOICE_BOOKING_READ_PORT` |
| `customer_capture` | Rental | Medium | F-03 | Rental customers service |
| `availability_check` | Core/rental | Medium | F-03 | Vehicle/availability ports |
| `price_quote` | Billing | Medium | F-03 | Pricebook read |
| `booking_create` | Rental | High | F-03 | Bookings workflow + approval |
| `booking_modify` | Rental | High | F-03 |同上 |
| `booking_cancel` | Rental | High | F-03 |同上 |
| `handoff_human` | CC/Ops | Medium | F-03 | Tasks/support |
| `conversation_summary` | Voice | Low | F-02 | Voice persistence |

Each tool: JSON schema, audit event, idempotency key, rate limit, entitlement check, caller verification (**F-04**).

## Read-first policy

Production writes only after security certification (**ODC-VAI-007**). Until then, write tools remain behind approval queue (`voice-mcp-approval`).

## Future channels

**F-05** documents shared contract shapes for Email/WhatsApp — no implementation in VAI phases.