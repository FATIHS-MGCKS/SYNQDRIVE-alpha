# HM-P2 P2-C implementation slice

| Field | Value |
|-------|-------|
| **Phase** | HM-P2 P2-C |
| **Branch** | `cursor/hm-p2c-implementation-29cb` |
| **Prerequisite** | P2-C scope on `main` (#2632) |
| **Credentialed / production** | **DENIED** |

## Scope delivered

1. **No-outbound-live / simulator safety** — `high-mobility-outbound.policy.ts` + `HighMobilityOutboundGuardService`; wired into health + telemetry fleet clearance POST/DELETE paths.
2. **Tenant boundary** — `high-mobility-webhook-tenant.policy.ts`; webhook processing rejects linked-vehicle org mismatch.
3. **Worker recovery** — `HighMobilityWebhookDeliveryService.replayClaimedDelivery` + recovery unit spec; MQTT ingestion dedupe unchanged (message_id).

## Tests

| Suite | Path |
|-------|------|
| Outbound policy | `config/high-mobility-outbound.policy.spec.ts` |
| Webhook tenant | `high-mobility-webhook-tenant.policy.spec.ts` |
| Delivery recovery | `high-mobility-webhook-delivery.recovery.spec.ts` |

## Sequencing

Independent technical + security review PR before merge (matrix).