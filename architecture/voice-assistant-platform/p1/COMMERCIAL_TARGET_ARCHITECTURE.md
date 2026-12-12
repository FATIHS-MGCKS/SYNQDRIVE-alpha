# VAI P1 — Commercial target architecture

**Owner requirements (binding product intent, not parameters):** OR-VAI-CR-01..03.

## Model comparison (proposal)

| Model | Pricebook fit | Trial (OR-VAI-CR-02) | Risk |
|-------|---------------|----------------------|------|
| Fixed monthly add-on | **Strong** — SKU per org tier | Included minutes optional | Predictable revenue |
| Sub + included minutes + overage | **Strong** — tiered prices | Trial = zero SKU + allowance | Needs metering reconciliation |
| Usage-only | Moderate — metered price | Harder to cap acquisition cost | Provider exposure |
| Base + usage | **Recommended candidate** | Trial on base waiver + minute cap | Balanced |

**Recommended (unapproved):** **Base subscription + included minutes + overage** via canonical Pricebook; `voice-billing` ledger as **minute truth** reconciled to Stripe (ODC-VAI-005).

## Free test comparison

| Option | Provider cost exposure | Recommendation |
|--------|------------------------|----------------|
| Time-limited trial | Medium | Combine with minute cap |
| Fixed free minutes | **Controlled** | **Preferred core** |
| Browser simulation only | Low | Good for step 11 default |
| Real PSTN test | Higher | Opt-in, Master policy, DEFERRAL-04 |

**Recommended hybrid (unapproved):** Simulation + **optional** limited PSTN test with hard provider spend ceiling (ODC-VAI-COM-01,04,13).

## Metering target

- Canonical event: `VoiceUsageEvent` with provider correlation IDs  
- Rounding: billable seconds → invoice granularity (ODC-VAI-COM-09)  
- Failed/abandoned/transfer: explicit rules before implementation  

## Stripe / SKU

**BLOCKED_PENDING_EVIDENCE** — DEFERRAL-05; coordinate Billing workstream (X-01).

## Margin visibility

Master Admin shows **estimated** provider cost + **invoiced** revenue — label estimates vs reconciled (no false precision).