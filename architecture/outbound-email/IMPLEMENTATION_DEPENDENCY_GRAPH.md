# EMI — Implementation dependency graph

## DAG (logical)

```mermaid
flowchart TB
  ADM[Owner Plan Admission]
  P6S1[P6-S1 Catalog SKU EUR0]
  P3S1[P3-S1 Dispatch façade]
  P3S3[P3-S3 IAM migration]
  P3S4[P3-S4 Ledger idempotency]
  P4S1[P4-S1 Global domain claim]
  P4S2[P4-S2 Domain register verify]
  P4S3[P4-S3 Fail-closed CUSTOM_DOMAIN]
  P5S5[P5-S5 Suppression]
  P5S2[P5-S2 Rental producers]
  P6S4[P6-S4 Quota atomic]
  P7S4[P7-S4 CC Email parity]
  P7S6[P7-S6 Legacy retirement]
  P8[P8 Integrated certification]
  PV[Provider validation gate]

  ADM --> P6S1
  ADM --> P3S1
  P3S1 --> P3S3
  P3S1 --> P3S4
  P3S1 --> P4S1
  P6S1 --> P4S2
  P4S1 --> P4S2
  P3S4 --> P5S2
  P4S2 --> P4S3
  P3S3 --> P5S2
  P5S2 --> P5S5
  P3S4 --> P6S4
  P6S1 --> P6S4
  P4S3 --> P7S4
  P6S4 --> P7S4
  P7S4 --> P7S6
  P7S6 --> P8
  P4S2 --> PV
  PV --> P8
```

## Critical path (sequential)

1. **Owner Plan Admission** + **P6-S1** (SKU/feature — Billing coordination)
2. **P3-S1 → P3-S3 → P3-S4** (canonical dispatch + IAM + ledger)
3. **P4-S1 → P4-S2 → P4-S3** (domains + fail-closed)
4. **P5-S2 → P5-S5** (producers + suppression)
5. **P6-S4** (quotas)
6. **P7-S4 → P7-S6** (CC parity + legacy retirement)
7. **P8** (certification)

## Safe parallel groups (after P3-S1)

| Group | Phases | Condition |
|-------|--------|-----------|
| **G1** | P3-S3 IAM / P3-S6 credentials / P4-S1 schema design | No shared migration conflict |
| **G2** | P5-S1 producer inventory / P6-S3 usage schema | Read-mostly on billing |
| **G3** | P7-S1 Master shell / P5-S3 webhooks | API contracts frozen in OpenAPI/DTO review |
| **G4** | P7 i18n key prep / backend P5 | Strings only after UX contract lock |

## Cross-workstream prerequisites

See [`CROSS_WORKSTREAM_ADMISSION_MATRIX.md`](CROSS_WORKSTREAM_ADMISSION_MATRIX.md). Highest risk: **Billing P7+** (pricebook traceability), **Master Dashboard P3** (integrations hub), **IAM** (invite services).