# PDI — Phase dependency graph

```mermaid
flowchart TB
  ADMIT[Owner Plan Admission]
  P3[PDI-P3 Backend read models + F-008]
  P4[PDI-P4 Security / MFA / search API]
  P5[PDI-P5 Unified hub UI]
  P6[PDI-P6 Drawer + typeahead]
  P7[PDI-P7 Certification]
  P8[PDI-P8 Closeout]
  IAM_MFA[PDI-TD-IAM-MFA-001 coordination]
  VO_SEARCH[PDI-TD-VO-SEARCH-001 coordination]

  ADMIT --> P3
  P3 --> P5
  P3 --> P4
  P4 --> IAM_MFA
  P4 --> VO_SEARCH
  P4 --> P6
  P5 --> P7
  P6 --> P7
  P7 --> P8

  subgraph parallel [Parallel tracks after admission]
    P3
  end
```

**Parallel execution tracks:**

| Track | Phases / tasks | Serialize when |
|-------|----------------|----------------|
| A | P3 (incl. F-008) | Shared Prisma migration PR active |
| B | P4 plate serializer (no IAM block) | — |
| C | P5 after P3 list API merged | FE conflicts on hub file |
| D | P6 after P4 search + P3 detail | — |
| E | IAM MFA mapping (external) | Intel certification |
| F | VO search extension (external) | Picker certification |

**PHASE_SPECIFIC_BLOCKERS:** Intelligence GA (MFA); install picker GA (VO search). **WORKSTREAM_BLOCKERS:** concurrent `PhysicalDevice*` migration only.