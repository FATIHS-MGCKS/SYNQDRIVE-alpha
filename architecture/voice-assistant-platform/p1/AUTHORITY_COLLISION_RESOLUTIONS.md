# VAI P1 — Authority collision resolutions (Owner-reconciled target)

**Documentation-only** — runtime closure requires P2+ implementation. **Owner decisions:** ODC-VAI-001 F+, 003 C, 004 B+, 005 B, 007 B+, COM-07 B++, COM-10 C, COM-13 C+.

## COL-01 — VoiceConversation vs CC thread

| Field | Proposal |
|-------|----------|
| Canonical write | `VoiceConversation` lifecycle via webhook pipeline |
| CC thread | **Projection** read model for Inbox |
| Migration | Backfill projection; no dual writes |
| ODC | Informs ODC-VAI-004 / CC coordination (X-02) |
| Tests | Projection contract tests + CC voice ops |

## COL-02 — Voice billing vs platform Billing SKU

| Field | Proposal |
|-------|----------|
| Canonical commercial | **Billing + Pricebook** (`addon.voice_agent`) |
| `voice-billing` | Usage ledger + reconciliation only |
| Rejected | Separate Stripe products owned only by voice module |
| ODC | **ODC-VAI-003**, **ODC-VAI-005**, **ODC-VAI-COM-10** |
| Evidence | DEFERRAL-05 |

## COL-03 — Dual webhook audit tables

| Field | Proposal |
|-------|----------|
| Target | Single unified `VoiceProviderWebhookEvent` (+ Twilio-specific fields) |
| Migration | Read `TwilioWebhookEvent` historical; stop dual insert |
| Finding | **VAI-F-P2-001** closure: single audit model + migration plan |
| Owner decision required? | **No** — engineering default; Owner visibility via audit change record |
| ODC | Informs **ODC-VAI-001** observability only (not a standalone ODC) |
| Tests | Idempotent ingest + no duplicate audit rows |

## COL-04 — ElevenLabsService vs ProviderAdapter

| Field | Proposal |
|-------|----------|
| SSOT | **ElevenLabsProviderAdapter** |
| Deprecate | `ElevenLabsService` → RETIRE (B10) |
| ODC | Part of ODC-VAI-001 provider consolidation |

## COL-05 — controlPlane vs admin.overview

| Field | Proposal |
|-------|----------|
| SSOT | **control-plane** APIs + Master Control Center UI |
| Retire | R02, F-P3-004 client paths |
| ODC | ODC-VAI-004 |

## COL-06 — BookingsService vs VOICE_BOOKING_READ_PORT

| Field | Proposal |
|-------|----------|
| Status | **Port pattern retained** (POST-P6 closed) |
| Target | Expand ports for write tools via Rental contracts — no Core→Rental service import |
| ODC | ODC-VAI-007 tool writes