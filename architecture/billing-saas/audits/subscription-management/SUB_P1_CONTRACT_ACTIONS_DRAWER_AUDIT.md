# SUB P1 — Contract Actions drawer audit (SUB-A07)

**Mounted:** `BillingOrgDetailDrawer` + `useMasterOrgContract` from `BillingControlCenter` / `BillingSubscriptionDetailView`.

**Not mounted from org detail billing tab** — OBS-006 contributor.

Mutations: full lifecycle + discounts + `adminSyncStripe`; idempotency keys; reload on success; parent `onContractUpdated` refreshes **overview only** (SUB-F-008).

**Legacy/dead:** `BillingOverviewTab`, `SubscriptionsView` alias, unmounted `BillingPaymentMethodsTab`.

`CONTRACT_ACTIONS_DRAWER_VERDICT`: **FUNCTIONAL_BUT_ISOLATED** (drawer works; cross-surface sync weak).