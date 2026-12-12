# WBI — Phase dependency DAG (P3–P13 + RELEASE)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Implementation** | **NOT AUTHORIZED** |
| **Autonomous merge** | **NOT AUTHORIZED** |
| **Edge legend** | **HARD_BLOCKING** · **SOFT_DEPENDENCY** · **FOREIGN_PRODUCER_PENDING** · **OWNER_PARAMETER_PENDING** · **RELEASE_ONLY** |

## 1. Mermaid DAG

```mermaid
flowchart TB
  ADM[WBI-P2 Owner Plan Admission]
  P3[WBI-P3 Multi-tenant persistence]
  P4[WBI-P4 Security IAM gateway]
  P5[WBI-P5 Durable async messaging]
  P6[WBI-P6 Meta lifecycle signup]
  P7[WBI-P7 CC migration AI decouple]
  P8[WBI-P8 Master and Org admin UX]
  P9[WBI-P9 Templates media flows]
  P10[WBI-P10 Deterministic automation]
  P11[WBI-P11 WhatsApp Calling VAI]
  P12[WBI-P12 Billing metering]
  P13[WBI-P13 Terminal certification]
  REL[WBI-RELEASE Controlled production]

  CC01[[CC-01 Canonical CC APIs]]
  BILL03[[BILL-03 Meter schema]]
  VAI02[[VAI-02 Calling handoff contract]]
  OWNERCOMM[[Commercial Owner params]]

  ADM --> P3
  P3 -->|HARD_BLOCKING| P4
  P4 -->|HARD_BLOCKING| P5
  P3 -->|HARD_BLOCKING| P6
  P4 -->|HARD_BLOCKING| P6
  P5 -->|HARD_BLOCKING| P7
  P6 -->|SOFT_DEPENDENCY| P7
  P4 -->|SOFT_DEPENDENCY| P8
  P5 -->|SOFT_DEPENDENCY| P8
  P6 -->|SOFT_DEPENDENCY| P8
  P5 -->|HARD_BLOCKING| P9
  P6 -->|HARD_BLOCKING| P9
  P7 -->|HARD_BLOCKING| P10
  P5 -->|SOFT_DEPENDENCY| P10
  P4 -->|SOFT_DEPENDENCY| P11
  P6 -->|SOFT_DEPENDENCY| P11
  P11 -.->|FOREIGN_PRODUCER_PENDING| VAI02
  P5 -->|SOFT_DEPENDENCY| P12
  P4 -->|HARD_BLOCKING| P12
  P12 -.->|OWNER_PARAMETER_PENDING| OWNERCOMM
  P12 -.->|FOREIGN_PRODUCER_PENDING| BILL03
  P7 -.->|FOREIGN_PRODUCER_PENDING| CC01
  P3 --> P13
  P4 --> P13
  P5 --> P13
  P6 --> P13
  P7 --> P13
  P8 --> P13
  P9 --> P13
  P10 --> P13
  P11 --> P13
  P12 --> P13
  P13 -->|RELEASE_ONLY| REL
```

## 2. Critical path

**ADM → P3 → P4 → P5 → P7 → P10 → P13 → RELEASE**

Longest foreign gate path (calling): **P11** blocked on **VAI-02** until **PROPOSED → VERIFIED**; does **not** block messaging critical path.

## 3. Parallel execution matrix

| Parallel lane A | Parallel lane B | Isolation rule |
|-----------------|-----------------|----------------|
| P6 Meta signup (after P3+P4) | P5 async hardening (after P4) | Separate write scopes; shared prisma only via MOI coordination |
| P8 UX (API stubs/mocks) | P9 templates (after P5+P6) | FE vs provider services |
| P11 Calling design | P7 CC projection | No VAI runtime in WBI until handoff contract pinned |
| P12 metering schema design | P10 automation rules | Billing authority owns catalog/meters |

## 4. Phase resumption rules

1. **FOREIGN_PRODUCER_PENDING:** consumer phase may merge **flag-off** slices; production enablement **HOLD** until producer evidence URL + merge SHA recorded in [`CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2.md`](CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2.md).
2. **OWNER_PARAMETER_PENDING:** infrastructure phases **continue**; meter **emission to Stripe/customer** remains **off** until commercial Owner decision closed.
3. **BEHIND main:** admitted implementation phases rebase onto latest `main` before exact-HEAD certification (Coordinator V1.1 §18–22).
4. **HOLD:** document blocker ID, independent work permitted column from cross-workstream register; do not waive CC-01 or BILL-02 gates.

## 5. Dependency class summary

| Phase | HARD predecessors | Foreign / Owner gates |
|-------|-------------------|------------------------|
| P3 | Plan admission | — |
| P4 | P3 | — |
| P5 | P4 | — |
| P6 | P3, P4 | G-META-01 external |
| P7 | P5 | CC-01 for default projection |
| P8 | P4+ (SOFT) | FEUX product contracts |
| P9 | P5, P6 | G-META-02 templates |
| P10 | P7 | WF-01 optional |
| P11 | P4+ (SOFT) | VAI-02 calling |
| P12 | P4, P5 hooks | BILL-03, commercial OD candidates |
| P13 | P3–P12 feature-complete per contracts | — |
| RELEASE | P13 + Owner deploy | All production gates |