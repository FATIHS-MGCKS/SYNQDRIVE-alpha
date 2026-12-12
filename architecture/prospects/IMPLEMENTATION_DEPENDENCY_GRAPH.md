# PRS — implementation dependency graph

## Critical path (serial minimum)

```
P2 Owner plan admission
  → P3-S1 schema + migration baseline
  → P3-S3 REST list/detail + DTOs
  → P4-S2 import confirm + entity resolution
  → P5-S1 wire MA list/detail
  → P6-S1 budget + research job shell
  → P6-S3 OP-002 bounded runtime verification
  → P7-S1 conversion saga (requires Org duplicate API or waiver)
  → P8 integrated certification
  → P9 Owner production admission (documentation)
```

## DAG (mermaid)

```mermaid
flowchart TD
  P2A[P2 Owner plan admission]
  P3[P3 Backend foundation]
  P4[P4 CSV and resolution]
  P5[P5 MA UI and geo]
  P6[P6 Mistral scoring lifecycle]
  P7[P7 Conversion manual compliance]
  P8[P8 Certification]
  P9[P9 Production readiness docs]
  ORG[Organizations duplicate API coord]
  IAM[IAM permission slugs PR]
  P2A --> P3
  P3 --> P4
  P3 --> P5
  P4 --> P5
  P3 --> P6
  P4 --> P6
  IAM --> P3
  P5 --> P8
  P6 --> P8
  ORG --> P7
  P3 --> P7
  P7 --> P8
  P8 --> P9
```

## External workstream dependencies (read/coordination)

| Workstream | PRS dependency |
|------------|----------------|
| Organizations | Duplicate detection API (PRS-AF-004); `createWithAdmin` for conversion |
| IAM | `master.prospects.*` permission definitions |
| Billing / Catalog | Conversion confirmation (read-only contracts until P7) |
| Master Dashboard | `totalProspects` KPI — **REUSE**; no schema conflict |
| EMI / Communication | **No** PRS outreach automation |
| MOI | Coordinator manual mergeability protocol only |
| Mistral platform | `LlmGatewayService` — **READ_ONLY** |