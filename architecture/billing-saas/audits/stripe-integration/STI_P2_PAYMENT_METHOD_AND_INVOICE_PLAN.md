# STI-P2 — Payment methods, invoices, and dunning (provider layer)

**Packages:** STI-PLAN-A04, STI-PLAN-A05  
**Primary PRs:** STI-P2-PR-012, STI-P2-PR-014, STI-P2-PR-016  
**Findings:** STI-F010–F016, STI-F020

## Hybrid payment methods (OD-004) — STI provider surface

SUB owns Payment Element UI and Master Admin flows. STI provides:

- **SetupIntent** creation with org/customer binding, return URL contract, SCA/3DS handling via Stripe
- **Customer Portal** session minting for self-serve PM management
- Secure **handoff tokens** for admin-initiated setup (short-lived, org-scoped)
- Webhooks: `payment_method.attached`, `setup_intent.succeeded` / `canceled` / `setup_failed`
- PM mirror table: default flag, card vs SEPA (only after capability verification), **never** store PAN/CVC

### Flows

| Flow | STI | SUB |
|------|-----|-----|
| Embedded setup | SetupIntent API | Renders Element |
| Portal | Billing portal session | Link/redirect UX |
| List/set default/remove | Mirror + Stripe API | Authorization + UI |

Tenant isolation and IAM financial permissions enforced on every STI route (OD-007).

## Invoices and payments (STI-F012–F015)

- Handle `invoice.*` and `payment_intent.*` / `charge.*` events
- Mirror semantics: **missing** (not yet fetched), **pending** (open/processing), **failed** (terminal failure with reason)
- APIs: list, detail, PDF URL proxy contract (Stripe-hosted PDF)
- Completeness criteria in `STI_P1_PAYMENT_AND_INVOICE_FLOW_MATRIX.md` — close gaps in PR-014

## Dunning integration (STI-F016, OPD-01)

- **Retry authority:** SYNQDRIVE does **not** implement a first-party dunning scheduler (STI-F016). Eligible automatic invoice retries are **Stripe Smart Retry** (`STRIPE_DUNNING_RETRY_AUTHORITY` in `stripe-opd01-provider-evidence.ts`).
- **Evidence ingress (STI-P2-PR-016):** On `invoice.payment_failed`, `payment_intent.payment_failed`, and `invoice.paid`, the webhook stack emits `cbe.sti.opd01-provider-settlement-evidence.v1` through `SubscriptionLifecycleService.ingestLifecycleCommand` as **`MarkPastDue`** (failure) or **`ClearPastDue`** (settlement), with evidence in `payload` / `providerFinancialFacts`, when `STRIPE_WEBHOOK_LIFECYCLE_ADAPTER_ENABLED=true` and `STRIPE_OPD01_PROVIDER_EVIDENCE_ENABLED` is not `false`.
- **SUB ownership:** Grace anchor, reminders, and product degradation remain SUB (OPD-01); STI **must not** suspend or reactivate product access locally.
- **No duplicate charge attempts:** Stripe Smart Retry is the provider retry path; SUB policy governs grace/comms; STI does not enqueue competing retry jobs.

## Dependencies

- `CBE-GATE-SF1`
- SUB grace engine ingress contract (peer)

## Evidence

- Integration tests for webhooks and API contracts
- Test Mode: PM setup success/abandon/fail; invoice PDF; payment_failed → SUB evidence (joint acceptance)