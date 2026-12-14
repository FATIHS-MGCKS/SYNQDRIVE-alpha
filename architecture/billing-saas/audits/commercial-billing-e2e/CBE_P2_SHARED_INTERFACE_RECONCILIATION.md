# CBE-P2 — Shared interface reconciliation (10 rows / G01–G06)

Source: `CBE_P0_SHARED_INTERFACE_REGISTER.md`, STI `STI_P1_SHARED_INTERFACE_COVERAGE.json`, SUB SUB-P1 interface notes.

| G | Interface | Producer | Consumer | Data authority | Mutation authority | Conflicts (CBE-P2) | Future contract change | Owner WS | Acceptance |
|---|-----------|----------|----------|----------------|--------------------|--------------------|------------------------|----------|------------|
| G-01 | Outbox `SUBSCRIPTION_CHANGED` | SUB lifecycle TX | STI `BillingStripeSyncListener` | Outbox tables | SUB write / worker deliver | **STI-F003** aggregateId=`sub_*` vs local UUID listener | Normalize event key + idempotency contract | STI+SUB | Webhook recovery + ordering tests |
| G-02 | Master billing delegate | Users/IAM | Billing controllers | JWT permissions | Users grant / Billing enforce | SUB-F-023 MFA/delegate gaps | Document delegate mutation matrix | SUB+IAM | Master billing E2E |
| G-03 | Entitlements read | Products | Guards, APIs | `OrganizationProduct` | Products assign | **RCG-002** dual plane | Owner convergence (no selection here) | CBE | Entitlement vs billing cancel matrix |
| G-04 | Billing HTTP clients | Billing API | Frontend tabs | Org-scoped auth | Route guards | PM/invoice error semantics | OpenAPI + error code catalog | SUB+STI | OBS payment/invoice flows |
| G-05 | Architecture contracts | billing-saas docs | All impl phases | Markdown | Owner PR | Drift vs code (STI/SUB findings) | Version seals post-Owner decisions | CBE | Contract conformance review |
| G-06 | PROGRESS_LEDGER | Merged PRs | Coordinators | Ledger file | Append-only | None for CBE-P2 | CBE-P2 row on merge | CBE | Ledger validator in CI |

### STI ten-facet coverage mapping

STI-P1 documented **10** shared-interface facets aligned to G-01–G-06 (outbox, webhooks, setup intents, invoices, catalog consumer, admin Stripe routes, entitlement boundary, portal, test hooks, observability). Each maps to the same producer/consumer split above; conflicts roll up to **RCG-001**–**005** and Owner decisions.

**SHARED_INTERFACES_RECONCILED:** 10/10 inventory rows + STI facet pack; no orphaned interface owner.