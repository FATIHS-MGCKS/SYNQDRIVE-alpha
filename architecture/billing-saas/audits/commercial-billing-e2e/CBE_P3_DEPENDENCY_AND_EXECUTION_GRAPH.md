# CBE-P3 — Dependency and execution graph

```mermaid
flowchart LR
  OD[Owner decisions recorded]
  IAM[IAM granular slugs design]
  LIFE[Lifecycle + outbox fix]
  ADAPTER[Webhook adapter]
  BRIDGE[Entitlement Bridge]
  CPA[Conditional activation UX]
  DISC[Discount lifecycle + STI projection]
  CAT[Catalog sync published-only]
  PM[Hybrid PM]
  INV[Invoice mirror UX]
  ACC[Joint acceptance T3]

  OD --> IAM
  OD --> LIFE
  LIFE --> ADAPTER
  ADAPTER --> BRIDGE
  BRIDGE --> CPA
  LIFE --> DISC
  DISC --> ACC
  LIFE --> PM
  PM --> INV
  CAT --> DISC
  IAM --> CPA
```

## Prerequisites (implementation planning order)

1. **Phase A — Integrity:** Lifecycle authority + outbox ID + webhook adapter (OD-005).
2. **Phase B — Access:** Bridge + conditional activation (OD-001/002) + IAM slugs design (OD-007).
3. **Phase C — Money:** Discount lifecycle + projection (OD-003); catalog sync hook (OD-006) per Pricebook milestone.
4. **Phase D — UX:** Hybrid PM + invoice surfaces (OD-004).
5. **Phase E — Certification:** Joint acceptance T3 harness.

## Safe parallel work (after Phase A)

- STI: API version pin, mirror hardening, SetupIntent routes.
- SUB: BillingTab perf, drawer consistency, Bridge implementation.
- IAM: slug definitions (no grants).

## Protected plans

- **Pricebook P3–P7:** unchanged; catalog consumer arm only via Owner auth per OD-006.
- **Master Dashboard V2 / Billing KPI:** consume Bridge + lifecycle events; no plan edits in P3.

**DEPENDENCY_GRAPH_READY:** YES