# CBE P0 — STI deep-audit handoff (proposed)

**Stripe Integration (STI)** — external payment infrastructure, sync, webhooks, reconciliation, environment correctness.

## Dual entitlement plane — STI synchronization scope

When **SUB** mutates `BillingSubscription` / items (lifecycle, assign, cancel), **STI** must verify:

- `BillingStripeSyncListenerService` / `StripeSubscriptionOrchestratorService` / webhooks keep Stripe subscription status aligned with DB intent.
- Gaps where **operational** `OrganizationProduct` changes do **not** trigger Stripe sync (expected) vs commercial changes that **must** trigger sync (failure mode for OBS-001/003 display drift).

No entitlement unification work in STI — only provider mirror correctness and reconciliation.

## Objectives

1. Verify Stripe TEST/LIVE separation and account identity on catalog mappings end-to-end.
2. Map webhook matrix (24 types) to DB mirrors — identify gaps vs Owner OBS-009/010.
3. Assess reconciliation scheduler + dead-letter recovery (HF-001, HF-002).
4. Distinguish **mocked** sandbox matrix vs genuine Stripe Test Mode evidence.
5. Confirm payment method and invoice flows (SetupIntent, Customer Portal, mirror services).

## Included surfaces (inventory IDs)

CBE-INV-0004, 0009–0011, 0013, 0015–0017, 0020, 0022, 0025, 0030–0035 (Stripe models), 0068, 0079, 0093, 0110, plus shared webhook security util.

## Excluded

- Rental Stripe Connect (`PaymentsModule`) — out of scope unless Owner expands.
- Pricebook **commercial semantics** (assignability, tiers) — **EXISTING_PRICEBOOK** / **SUB** unless Stripe catalog mapping implicated.
- Voice billing ledger.

## Owner observations

OBS-007 (MA PM), OBS-009 (invoice open), OBS-010 (add PM), OBS-001 (cancelled display vs Stripe truth).

## Historical findings

HF-001, HF-002, HF-007 (2B.5), open #969.

## Specialized audit packages (proposed)

| Package | Focus |
|---------|--------|
| STI-A01 | Environment + account identity |
| STI-A02 | Webhook ingress + idempotency + matrix coverage |
| STI-A03 | Outbound sync (listener, orchestrator, sync-stripe HTTP) |
| STI-A04 | Invoice + payment ledger mirror |
| STI-A05 | Payment methods + SEPA |
| STI-A06 | Reconciliation + drift auto-fix |
| STI-A07 | Test evidence (mock vs Test Mode) |

## Required runtime evidence

- Stripe Test Mode **read-only** inventory or Owner-approved write harness.
- Webhook delivery logs (sanitized) or replay fixture parity proof.
- Production: **only** if Owner authorizes read-only refresh of P1R class findings.

## Negative-path verification

Invalid signature, wrong livemode, duplicate webhook id, detached PM, voided invoice, subscription deleted in Stripe only.

## Shared dependencies

`SUBSCRIPTION_CHANGED` outbox (SUB); KPI read port (read-only).

## Preliminary acceptance criteria

- Complete webhook matrix ↔ handler map with no orphan event types.
- Reconciliation drift taxonomy documented with owner for each auto-fix.
- Environment lock cannot cross TEST/LIVE mappings.
- Evidence bundle separating mock CI vs Test Mode runs.

## Uncertainties

Production Stripe mode and mapping state **UNVERIFIED** post-P7 merge.

**STI_DEEP_AUDIT_HANDOFF_READY:** **YES** (pending Owner authorization to execute).