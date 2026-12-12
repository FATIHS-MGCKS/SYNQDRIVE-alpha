# VAI P1 — Commercial target architecture (Owner-consolidated)

**Owner requirements:** OR-VAI-CR-01..03. **Binding commercial fact:** initial regular Voice Add-on **EUR 0.00** (ODC-VAI-002, COM-01 D+, COM-05 D). **No other numeric parameters approved.**

**Decisions:** ODC-VAI-005 **B**; COM-01 **D+** through COM-13 **C+** — see [`OWNER_DECISION_COVERAGE_MATRIX.md`](OWNER_DECISION_COVERAGE_MATRIX.md).

## Two commercial concepts (COM-01 D+)

1. **Regular Voice Add-on** — bookable product (initially EUR 0.00) via canonical Billing.  
2. **Configurable limited trial** — optional future commercial operation with caps (minutes, duration, PSTN scope) via Pricebook — distinct eligibility from regular add-on (COM-02).

Free customer pricing **≠** unlimited provider spend (COM-04).

## Model comparison (historical analysis; Owner selected flexible packages COM-05 D)

| Model | Pricebook fit | Trial (OR-VAI-CR-02) | Risk |
|-------|---------------|----------------------|------|
| Fixed monthly add-on | **Strong** — SKU per org tier | Included minutes optional | Predictable revenue |
| Sub + included minutes + overage | **Strong** — tiered prices | Trial = zero SKU + allowance | Needs metering reconciliation |
| Usage-only | Moderate — metered price | Harder to cap acquisition cost | Provider exposure |
| Base + usage | **Recommended candidate** | Trial on base waiver + minute cap | Balanced |

**Owner-approved:** Multiple configurable packages (free/paid), recurring base, included minutes, optional overage, Pricebook versioning — **no second pricing engine** (COM-05 D). Voice Usage Ledger reconciles to Billing (ODC-VAI-005 B). **Do not** silently enable paid overage on initially free package without customer authorization.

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