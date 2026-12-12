# HM-P2 P2-B implementation (webhook inbox + parsing)

| Field | Value |
|-------|-------|
| **Phase** | HM-P2 deliverable P2-B (partial) |
| **Branch** | `cursor/hm-p2b-webhook-inbox-4ad4` |
| **Prerequisite** | P2-A merged `b6943be59b412da26c3400453ec1c27401b06d8c` |
| **Credentialed / production** | **DENIED** |

## Deliverables

| Finding | Change |
|---------|--------|
| HM-F-026 | `hm_webhook_deliveries` table + `HighMobilityWebhookDeliveryService.claimDelivery` |
| HM-F-027 | `normalizeHmWebhookPayload` nested `fleet_clearance_changed` → canonical events |
| NC-03.2 | Controller passes `X-HM-Delivery` + payload SHA-256 into `ingestWebhook` |

## Tests

| Suite | Opt-in |
|-------|--------|
| `high-mobility-webhook-payload.parser.spec.ts` | unit |
| `high-mobility-webhook-delivery.postgres.integration.spec.ts` | `HM_P2B_WEBHOOK_DELIVERY_POSTGRES=1` |

## Reviews

Independent technical + security review **required** before merge (separate PR per HM-P1 pattern).