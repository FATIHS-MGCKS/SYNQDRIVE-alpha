# VAI P1 — Voice Agent Tool Gateway (Owner-approved target)

**Binding:** ODC-VAI-007 **B+** — real SYNQDRIVE business processes via canonical gateway; production writes **only after** security/entitlement/domain certification.

Addresses **VAI-F-P1-002**, **COL-06**.

## Architecture

- **Gateway:** `VoiceMcpGatewayModule` — single HTTP entry for EL agents.  
- **Read path:** MCP tools → `VOICE_BOOKING_READ_PORT` / Core read services — **no** direct `BookingsService` in Core.  
- **Write path:** `voice-mcp-write-tools` → approval queue → domain mutation services (Rental ports TBD).

## Owner-target capabilities (B+)

General information, hours, vehicle/service availability, **canonical price calculation**, authorized customer capture, booking create/modify/cancel, human handoff, conversation summaries (privacy-bound). Master defines global tools/policies; org configures permitted subset.

## Capability matrix (target classifications — implementation gated)

| Capability | Class |
|------------|--------|
| Business hours, branch info | READ_ONLY |
| Customer lookup | READ_ONLY (verified caller) |
| Availability / quotes | READ_ONLY / RESTRICTED (Pricing authority) |
| Booking inquiry | READ_ONLY |
| Booking create / change / cancel | WRITE_WITH_CONFIRMATION (post-certification) |
| Arbitrary SQL / admin | NOT_SUPPORTED |

## MCP enablement

**Read-only** remains safe production fallback. **Writes** per ODC-VAI-007 only after certification — no bypass of Booking/Customer/Price/Availability authorities; Rental ports only; idempotency + duplicate-booking protection required.