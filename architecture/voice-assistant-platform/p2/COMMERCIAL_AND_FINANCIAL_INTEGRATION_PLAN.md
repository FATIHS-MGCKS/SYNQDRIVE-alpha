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
- **Paid checkout:** **E-02** paid exit blocked until **D-05** + **DEFERRAL-05** / RO-VAI-04; free booking may proceed independently.
- Voice Usage Ledger: **reconcile only** (ODC-VAI-005).
- Budget policy = operational protection, not pricebook (COM-04 vs COM-03).

## Phase **D** deliverables

1. Entitlement resolver integration (**D-01**).
2. Package + trial state machine (**D-02**).
3. Budget atomic reservation (**D-03**).
4. Metering → Billing reconciliation (**D-04**).
5. Paid SKU wiring after **RO-VAI-04** (**D-05**).

**DEFERRAL-05** blocks **D-05** admission, not plan existence.