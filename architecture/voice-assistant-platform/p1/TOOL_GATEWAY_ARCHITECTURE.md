# VAI P1 — Voice Agent Tool Gateway (target)

Addresses **VAI-F-P1-002**, **COL-06**.

## Architecture

- **Gateway:** `VoiceMcpGatewayModule` — single HTTP entry for EL agents.  
- **Read path:** MCP tools → `VOICE_BOOKING_READ_PORT` / Core read services — **no** direct `BookingsService` in Core.  
- **Write path:** `voice-mcp-write-tools` → approval queue → domain mutation services (Rental ports TBD).

## Capability matrix (proposal)

| Capability | Class |
|------------|--------|
| Business hours, branch info | READ_ONLY |
| Customer lookup | READ_ONLY (authorized) |
| Booking inquiry / status | READ_ONLY |
| Booking create / change / cancel | WRITE_WITH_CONFIRMATION |
| Payment / pricing quotes | RESTRICTED (Billing authority) |
| Arbitrary SQL / admin | NOT_SUPPORTED |

## MCP enablement

**Default remain disabled** until ODC-VAI-007 Owner selects read-only vs controlled writes. No enablement merely because code exists.