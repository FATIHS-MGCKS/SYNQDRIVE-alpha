# VAI P1 — Telephony and conversation lifecycle (target)

Distinguish **provider telephony state** (Twilio/EL) from **SynqDrive business state** (`VoiceConversation`, entitlements, billing).

## State machine — org commercial + voice (proposal)

```mermaid
stateDiagram-v2
  [*] --> NOT_SUBSCRIBED
  NOT_SUBSCRIBED --> TRIAL_ELIGIBLE: org_discovered_addon
  TRIAL_ELIGIBLE --> TRIAL_ACTIVE: free_test_started
  TRIAL_ACTIVE --> TRIAL_EXHAUSTED: limits_reached
  TRIAL_ACTIVE --> PAID_PENDING: checkout_started
  TRIAL_EXHAUSTED --> PAID_PENDING: upgrade
  PAID_PENDING --> PAID_ACTIVE: subscription_active
  PAID_ACTIVE --> LIMIT_REACHED: usage_cap
  PAID_ACTIVE --> SUSPENDED: non_payment_or_policy
  LIMIT_REACHED --> PAID_ACTIVE: limit_reset_or_topup
  SUSPENDED --> PAID_ACTIVE: reinstate
  PAID_ACTIVE --> CANCEL_PENDING: cancel_requested
  CANCEL_PENDING --> CANCELLED: period_end
```

Names are **proposals** — reconcile with Billing FSM (`ODC-VAI-COM-*`).

## Call admission sequence (inbound — target)

```mermaid
sequenceDiagram
  participant TW as Twilio/EL
  participant WH as SynqDrive Webhook
  participant ENT as Entitlement Gate
  participant ORC as Orchestration
  participant DB as VoiceConversation
  participant CC as CC Projection

  TW->>WH: inbound event (signed)
  WH->>WH: verify signature + idempotency key
  WH->>ENT: org resolve + trial/paid + suspend check
  alt denied
    ENT-->>TW: reject TwiML / hangup
  else admitted
    ENT->>ORC: route topology A or B
    ORC->>DB: create/update conversation (org scoped)
    ORC->>TW: TwiML / bridge to agent
    ORC-->>CC: async projection event
  end
```

## Idempotency + webhook disorder

| Contract | Target behavior |
|----------|-----------------|
| Idempotency key | `(provider, externalCallId, eventType, payloadHash)` stored on `VoiceProviderWebhookEvent` / unified audit |
| Duplicate | Ack 200; no double billing usage |
| Delayed | Late events reconcile conversation terminal state; no reopen without Owner policy |
| Missing | Alert + reconciliation job; conversation → `UNKNOWN_TERMINAL` operational state |

## Lifecycle phases (operations)

1. Provider connection (platform credentials — Master only)  
2. Org onboarding + trial eligibility  
3. Number provision / assign  
4. Agent template + deployment  
5. Entitlement activation  
6. Inbound/outbound admission  
7. Tool execution (MCP gateway)  
8. Human escalation  
9. Post-call webhooks + usage metering  
10. CC projection + retention  
11. Suspension / deprovision / cleanup  

Each phase maps to components in `COMPONENT_DISPOSITION_MATRIX.md` and Owner decisions in `OWNER_DECISION_PACKAGE.md`.