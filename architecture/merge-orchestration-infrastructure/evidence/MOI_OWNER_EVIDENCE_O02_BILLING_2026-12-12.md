# MOI Owner evidence O-02 — Billing and zero-cost guard

| Field | Value |
|-------|-------|
| **Register ID** | O-02 |
| **Provenance** | Owner-supplied screenshots (2026-12-12) — **do not re-request** |
| **Classification** | **OWNER_CONFIGURATION_EVIDENCE** |

## Owner-attested account

| Field | Value |
|-------|-------|
| ACCOUNT | FATIHS-MGCKS |
| GITHUB_PLAN | FREE |
| GITHUB_MONTHLY_SUBSCRIPTION_USD | 0 |
| COPILOT_PLAN | FREE |
| COPILOT_MONTHLY_SUBSCRIPTION_USD | 0 |
| OBSERVED_BILLING_PERIOD | December 2026 |
| OBSERVED_GROSS_METERED_USAGE_USD | 816.50 |
| OBSERVED_INCLUDED_USAGE_DISCOUNTS_USD | 819.83 |
| NEXT_PAYMENT_DUE_DISPLAY | NONE |

## Account budgets (all USD 0)

ACTIONS, AI credit SKUs, Git LFS, Packages, Codespaces — **INCLUDED_USAGE_ALERTS=ON**.

## Interpretation (non-invoice)

| Term | Meaning |
|------|---------|
| Zero-budget configuration | Spend limits set to **$0** on metered SKUs |
| Gross metered usage | Activity meter — **not** claimed as amount due |
| Usage discounts | Included/free allowance accounting — **not** a fixed credit balance |
| **RUNTIME_ZERO_COST_FEASIBILITY** | **CONDITIONAL** until LITE-04 measures runner/artifact/API usage under load |

MOI-P1-BLK-COST: visibility **reconciled**; runtime certification **still required**.