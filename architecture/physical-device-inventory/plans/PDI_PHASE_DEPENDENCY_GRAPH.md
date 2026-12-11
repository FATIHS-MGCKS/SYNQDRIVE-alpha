# PDI — Phase dependency graph

```mermaid
flowchart TB
  ADMIT[Owner Plan Admission]
  P3[PDI-P3 Read models + F-008 + PDI-T-303 baseline omission]
  P4[PDI-P4 Serializer complete MFA search mutations]
  P5[PDI-P5 Unified hub UI]
  P6[PDI-P6 Drawer + typeahead]
  P7[PDI-P7 Certification]
  P8[PDI-P8 Closeout CERTIFIED_REPOSITORY_SCOPE]
  IAM_MFA[PDI-TD-IAM-MFA-001 DEPENDENCY_HOLD intel cert]
  VO_SEARCH[PDI-TD-VO-SEARCH-001 DEPENDENCY_HOLD picker cert]

  ADMIT --> P3
  P3 --> P5
  P3 --> P4
  P4 --> IAM_MFA
  P4 --> VO_SEARCH
  P4 --> P6
  P5 --> P7
  P6 --> P7
  P7 --> P8
```

**Parallel execution tracks:**

| Track | Phases / tasks | Serialize when |
|-------|----------------|----------------|
| A | PDI-PR-003A ∥ PDI-PR-003B (non-overlapping files) | Same-file conflict |
| B | P4 plate/mutation/search after P3 **with T-303 merged** | Serializer file overlap 003B/004A |
| C | P5 after P3 list API merged | Hub file single-writer |
| D | P6 after PDI-PR-004C (search + T-403) + P3 detail | — |
| E | IAM MFA mapping (external) | Intel **CERTIFIED** claim |
| F | VO search extension (external) | Picker **CERTIFIED** claim |

**P3 entry gate:** unrelated monorepo `schema.prisma` migration → **NON_BLOCKING**. **HOLD** only when migration is **PDI-incompatible** or changes shared PDI contracts without coordination.

**PHASE_SPECIFIC_BLOCKERS:** Intelligence certification (MFA); install picker certification (VO search). **Not** global workstream STOP.

**Intermediate security invariant:** PDI-PR-003B must not merge without **PDI-T-303** — no unauthorized plate exposure in repository state.