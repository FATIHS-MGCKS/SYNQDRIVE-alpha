# VAI P2 — Commercial and financial integration plan

**INITIAL_REGULAR_ADDON_PRICE_EUR=0.00** · **UNAPPROVED_NUMERICAL_PARAMETERS_INTRODUCED=NO**

## OR-VAI-CR product requirements

| ID | Plan implementation |
|----|---------------------|
| OR-VAI-CR-01 | Paid add-on via canonical Billing subscription (phase **D-05**); not a parallel store |
| OR-VAI-CR-02 | Distinct trial vs regular free package (**D-02**); simulation + optional capped PSTN per COM-01 D+ |
| OR-VAI-CR-03 | Master + Voice Commercial tabs edit **same** Pricebook records (**C-03**) |

## Principles (mandatory)

- No unlimited provider spending (COM-04, COM-13).
- No unauthorized paid overage on EUR 0 package (COM-05).
- No auto free→paid without customer authorization (COM-01, E-02).
- **Paid checkout:** **DEFERRAL-05** must close **before admission** of **D-05** paid commercial implementation (P1 lifecycle **C**, not deferred to production). **RO-VAI-04** is separate explicit Owner authorization. **E-02** paid checkout implementation cannot bypass **D-05** or mapping evidence. Free booking (**EUR 0.00** regular) proceeds independently on **D-02** + **E-02** free path.
- **Stripe:** **TEST** harness only under autonomous scope; **LIVE** mutations, real customer charges, and provider billing operations remain Owner-gated (**J-05**, DSRG, separate LIVE arm).
- Voice Usage Ledger: **reconcile only** (ODC-VAI-005).
- Budget policy = operational protection, not pricebook (COM-04 vs COM-03).

## Phase **D** deliverables

1. Entitlement resolver integration (**D-01**).
2. Package + trial state machine (**D-02**).
3. Budget atomic reservation (**D-03**).
4. Metering → Billing reconciliation (**D-04**).
5. Paid SKU wiring (**D-05**) only after **DEFERRAL-05** closure + **RO-VAI-04** + **D-01..04** complete.

| Gate | Applies to | Requirement |
|------|------------|-------------|
| **DEFERRAL-05** | **D-05 admission**, **E-02** paid implementation | Verified canonical Billing + Pricebook + Stripe mapping table (Billing authority) |
| **RO-VAI-04** | **D-05**, Stripe read/TEST scope | Explicit read-only authorization record |
| **LIVE Stripe** | Production paid launch (**J-05** if paid) | Separate Owner arm — not implied by plan admission |

**DEFERRAL-05** blocks **paid commercial implementation** admission, not master plan preparation or EUR **0.00** free-booking work.