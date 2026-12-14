# CBE-P2 — Cross-workstream dependency graph

```mermaid
flowchart TB
  subgraph governance [Governance]
    CBE_P0[CBE-P0 discovery]
    CBE_P2[CBE-P2 integration]
    OD[Owner decisions]
  end
  subgraph commercial [Commercial]
    SUB_P1[SUB-P1 audit]
    SUB_P2[SUB-P2 impl - not admitted]
  end
  subgraph stripe [Stripe]
    STI_P1[STI-P1 audit]
    STI_P2[STI-P2 impl - not admitted]
  end
  subgraph platform [Platform deps]
    PB[Pricebook P3-P7]
    MD[Master Dashboard V2]
    KPI[Billing KPI]
    IAM[IAM delegate]
    PC[Product catalog]
  end
  CBE_P0 --> SUB_P1
  CBE_P0 --> STI_P1
  SUB_P1 --> CBE_P2
  STI_P1 --> CBE_P2
  CBE_P2 --> OD
  OD --> SUB_P2
  OD --> STI_P2
  PB --> STI_P2
  PB --> SUB_P2
  IAM --> SUB_P2
  PC --> SUB_P2
  STI_P2 --> SUB_P2
  MD --> KPI
  SUB_P2 --> KPI
```

**Plan integrity:** EXISTING Pricebook admitted phases (P3–P7), Dashboard V2, and Billing KPI tracks are **unchanged** by this audit. STI-F005 / RCG-007 marks catalog consumer as **release gate**, not a bypass.

**Parallelizable packages (post-Owner decision):**

- STI: API version pin + webhook/outbox fix (RCG-001/008) can precede discount projection.
- SUB: UX/command fixes on G-04 independent of Stripe Test Mode harness once API errors stable.
- IAM delegate matrix (G-02) parallel to STI invoice mirror hardening if no shared DTO change.

**Requires coordination:** RCG-001 (lifecycle + webhook + outbox), RCG-002 (entitlements), RCG-003 (discounts).