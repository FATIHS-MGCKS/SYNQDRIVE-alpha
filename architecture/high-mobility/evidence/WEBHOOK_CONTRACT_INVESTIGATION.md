# Webhook contract investigation (P0 — no runtime fix)

**Sources:** HM public docs (webhooks.md, fetched 2026-12-09) vs `high-mobility-webhook.controller.ts` / `high-mobility-webhook.service.ts` / `dto/high-mobility.dto.ts` / `main.ts`.

## Provider contract (public documentation)

| Element | Official contract |
|---------|-------------------|
| Signature header (canonical) | `X-HM-Signature-256` — `sha256=` HMAC-SHA256 over **raw body bytes** |
| Legacy header | `X-HM-Signature` — deprecated SHA1 |
| Delivery ID | `X-HM-Delivery` — unique per delivery; retries reuse ID; consumers should be idempotent |
| Payload (current docs) | Nested JSON: `vehicle.vin`, `event.type` (e.g. `fleet_clearance_changed`), `event.action`, `application.id` |
| Duplicate / ordering | Duplicates and out-of-order explicitly possible |

## Repository implementation

| Element | Implementation | Match |
|---------|----------------|-------|
| Header read | `@Headers('x-hm-signature')` only | **MISMATCH** — does not read `X-HM-Signature-256` (HM-F-025) |
| Algorithm | HMAC-SHA256, `sha256=` prefix | Aligns with **-256** algorithm, not legacy SHA1 header name |
| Raw body | `NestFactory.create({ rawBody: true })` + `useBodyParser` `verify` captures buffer; controller uses `req.rawBody ?? Buffer.from(JSON.stringify(req.body))` | **PARTIAL** — raw path correct when parser runs; JSON fallback can break HMAC if `rawBody` missing (edge case **INFERRED**) |
| Legacy SHA1 | Not implemented | OK if `-256` header used — but header not read |
| Delivery ID | Not read, not stored | **GAP** (HM-F-026) |
| Idempotency / replay | Status history only; no delivery-id dedupe | **GAP** (HM-F-026) |
| Payload parsing | Flat `HmWebhookPayloadDto`: `event`, `vin`, `vehicleId` | **MISMATCH** vs nested `fleet_clearance_changed` schema (HM-F-027) |
| Event names handled | `fleet_clearance.approved`, `vehicle.approved`, etc. | May not match `event.action` from current webhook docs (**INFERRED** runtime breakage risk) |
| Fail-closed production | No secret → reject in production | **CONFIRMED** |
| Non-prod skip | No secret → skip verify | HM-F-008 |
| Automated tests | **None** located for HM webhook HMAC/delivery | HM-F-028 |

## Verdicts (P0)

| Topic | Verdict |
|-------|---------|
| **WEBHOOK_SIGNATURE_CONTRACT** | **PARTIAL_MISMATCH** — algorithm is SHA256 but wrong header; legacy header name may work only while HM still sends deprecated header |
| **WEBHOOK_REPLAY_PROTECTION** | **NOT_IMPLEMENTED** — no `X-HM-Delivery` persistence or dedupe |

**Credentialed verification:** NOT_PERFORMED (P0 ban).