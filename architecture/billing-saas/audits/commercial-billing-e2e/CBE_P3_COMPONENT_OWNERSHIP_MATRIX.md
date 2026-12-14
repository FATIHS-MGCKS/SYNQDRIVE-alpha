# CBE-P3 — Component ownership matrix

| Component | Owner WS | Writers | Readers | Shared? |
|-----------|----------|---------|---------|---------|
| `EntitlementBridgeService` | SUB | SUB (engine only) | Guards, Core APIs | **Shared consumption** |
| `SubscriptionLifecycleService` | SUB | SUB | STI adapter, UI | SUB writes |
| `StripeWebhookLifecycleAdapter` | STI | STI ingress | SUB | **Shared contract** |
| `BillingStripeSyncListener` | STI | STI consumer | — | STI |
| `StripeDiscountProjectionService` | STI | STI | SUB | **Shared contract** |
| `CommercialDiscountCommandHandler` | SUB | SUB | MA UI | SUB |
| `PricebookCatalogSyncWorker` | STI | STI | Pricebook | Coordinated trigger |
| Payment Element / SetupIntent routes | STI | STI APIs | SUB/MA UI | **Shared contract** |
| Invoice mirror services | STI | STI webhooks | SUB UI | STI writes mirror |
| `ProductLicenseGuard` | Products | — | — | Must call Bridge |
| IAM permission slugs | IAM | Users admin | All billing routes | Platform |
| Master/Org billing React surfaces | SUB | — | — | SUB UI ownership |
| Outbox + BullMQ workers | Billing infra | SUB/STI per event | Workers | Existing infra |

**Rule:** Neither STI nor SUB may modify the other’s **owned** module without PR in both workstreams when `COORDINATED` row applies.

**Authoritative exclusive file ownership:** `CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md` (supersedes ambiguous rows above for implementation).