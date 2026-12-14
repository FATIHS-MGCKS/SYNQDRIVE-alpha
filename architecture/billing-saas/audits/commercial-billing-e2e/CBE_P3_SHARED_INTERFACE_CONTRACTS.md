# CBE-P3 — Shared interface contracts (10 + G01–G06)

Supersedes **behavioral ambiguity** identified in CBE-P2; does not deploy runtime.  
**Schema precision:** `CBE_P3_SHARED_CONTRACT_SCHEMAS.md` | **Ownership:** `CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md`

| ID | G | Interface | Producer | Consumer | Mutation | P3 contract change |
|----|---|-----------|----------|----------|----------|---------------------|
| IF-01 | G-01 | Billing domain outbox | SUB lifecycle TX | STI sync listener | SUB writes | `aggregateId`=local UUID; versioned payloads |
| IF-02 | G-01 | Webhook → lifecycle | STI adapter | SUB commands | Adapter→SUB | `LifecycleCommandRequest` |
| IF-03 | G-02 | Master billing IAM | Users/IAM | Billing controllers | IAM grants | Granular slugs OD-007 |
| IF-04 | G-03 | Productive access read | Entitlement Bridge | Guards/APIs | Derived read | Bridge API replaces dual-plane inference |
| IF-05 | G-04 | Tenant billing HTTP | Billing modules | Rental UI | Scoped JWT | Error code catalog |
| IF-06 | G-04 | Master billing HTTP | Billing modules | Master UI | Master + MFA | PM + discount routes |
| IF-07 | G-05 | Architecture contracts | billing-saas docs | Impl phases | Owner PR | Seal `cbe.provider-sync.v1` |
| IF-08 | G-06 | PROGRESS_LEDGER | Merged PRs | Coordinators | Append | CBE-P3 row on merge |
| IF-09 | STI | Stripe catalog sync | Pricebook release | STI worker | Pricebook trigger | Published-only manifest |
| IF-10 | STI | Discount projection | SUB | STI orchestrator | SUB commands | Full lifecycle DTOs |

**SHARED_INTERFACES_SPECIFIED:** 10/10