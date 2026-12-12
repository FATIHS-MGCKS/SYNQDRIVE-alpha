# VAI P1 — Usage metering and reconciliation (Owner-approved target)

**Binding decisions:** ODC-VAI-005 (B), ODC-VAI-COM-09 (D), ODC-VAI-COM-10 (C).

## Authorities

| Concern | Canonical owner |
|---------|-----------------|
| Customer prices, packages, billing increments | **Pricebook** + **Billing** |
| Subscription lifecycle, invoices, Stripe sync | **Billing** |
| Voice measured usage & provider-cost observations | **Voice Usage Ledger** (target name: existing `voice-billing` hardened) |
| Commercial calculation | **Billing engine** — **no** separate Voice billing calculator as SSOT |

## Metering contract (target)

- Capture at finest **reliably available** provider precision (target: seconds); actual precision = **verify at implementation** (RO-VAI-03).
- Canonical **billable-seconds** semantics documented per call outcome (success, unanswered, failed, abandoned, transferred, test).
- Separate legs: AI conversation, telephony, transferred human leg — correlate via provider IDs.
- Idempotent ingest: duplicate webhooks must not duplicate billable usage (COL-03 unified audit).
- Late/corrected provider events: reconciliation jobs with versioned corrections; trial allowance vs included vs overage buckets (COM-03, COM-09).
- Rounding: configurable via Pricebook/Billing increment rules — deterministic, audited.

## Reconciliation

- Voice Usage Ledger → Billing usage records (not parallel invoice authority).
- Provider cost (Twilio, ElevenLabs, numbers) stored as **cost observations**; customer revenue **only** from Billing (COM-12).
- Label **estimated** vs **reported** vs **reconciled** on all Master analytics surfaces.

## Acceptance (target — not implemented)

- AC-METER-01: Duplicate webhook delivery → single billable unit.
- AC-METER-02: Trial minute exhaustion blocks new billable PSTN without entitlement upgrade.
- AC-METER-03: Transfer call does not double-count AI+human per approved rules table.