# SUB P1 — Pricebook consumption audit (SUB-A04)

Subscriptions consume published pricebooks via item/subscription pointers (`priceBookId`, `priceVersionId`, `priceTierId`), `PriceVersionAssignabilityService`, `PricebookService.findActiveVersion`, and `PricingResolverService` (item version → book active version → legacy sub pointers).

Usage snapshots (`BillingUsageSnapshot`) lock period pricing + `discountSnapshotJson` at period end.

**Respects admitted Pricebook P3–P7** — no duplicate catalog definition work in this audit.

| Check | Verdict |
|-------|---------|
| Published versions required for assign/activate | **PASS** (code guards) |
| Effective window enforcement at assign | **PASS** |
| Historical snapshot on locked usage rows | **PASS** |
| Consistent as-of across registry quantity vs price resolver | **FAIL** (SUB-F-020) |

`PRICEBOOK_CONSUMPTION_VERDICT`: **MOSTLY_CONSISTENT** with known as-of divergence risk.