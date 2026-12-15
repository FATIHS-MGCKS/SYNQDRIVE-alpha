# POPS-P2 — Owner Decision-to-implementation matrix (19)

| Decision | Option | Primary phases | Key artifacts | Acceptance evidence |
|----------|--------|----------------|---------------|---------------------|
| INC-01 | B+D | P4, P5, P6, P11 | Prisma incident tables, ingestion, read API | No duplicate authority; dual-read compare pre-cutover |
| INC-02 | C | P4, P5 | `incident_event`, temporal columns | Timestamp stability tests; no poll-as-occurrence |
| INC-03 | C | P6 | Provider registry + bundles | No empty shells; lazy load |
| XWS-01 | B | P3, P6, P11 | Shared read contracts, MAD adapters | Bilateral tests `29_` |
| HEALTH-01 | C | P5, P6 | Health publisher, dimension matrix | Retire `computeGlobalState` as authority |
| NAV-01 | B | P7.2 | URL + drawer state | `19_` scenarios |
| NAV-02 | C | P7.1–P7.8 | Five tabs | F10 visual regression PASS |
| RUN-01 | C | P8 | Registry + safe delivery | No auto-resolve |
| I18N-01 | C | P7.7, all FE | Semantic backend ids + 9 locales | `npm run i18n:check` |
| OBS-01 | C | P9 | Metrics + Grafana + logs gateway | No new VPS/SKU |
| SEC-01 | C | P3, P6, P9, P13 | IAM, redaction, audit | Negative auth suite |
| OD-12 | C | P10 | Retention worker + tiers | 12mo/90d/36mo verification |
| OD-13 | C | P4, P4.3 | Recurrence + admin reopen | Scenarios A–D tests |
| OD-14 | C | P3.3, P6+ | `21_` mapping live | 21 capabilities guarded |
| OD-15 | C | P9.4 | 3 export profiles | Step-up + redaction parity |
| OD-16 | B | P8.2 | Shared investigation state | **No** task assignment |
| OD-17 | B | P5.5, P10 | Maintenance windows | No monitoring disable |
| OD-18 | A | P11, P12, RELEASE | Direct cutover | **No** mandatory prod parallel |
| OD-19 | B | P13, RELEASE | Terminal cert → stop → DSRG | Owner deploy instruction |

## Rejected-option verification

| Rejected | Plan proof |
|----------|------------|
| OD-16 C | No subphase references collaboration/task WS |
| OD-17 advanced | `24_` explicit exclusions |
| OD-18 parallel observation | `32_` supersedes `33_` M1 duration |
| Unrestricted export | OD-15 allowlists only |
| Auto remediation | Zero phases |
| Auto deploy | RELEASE.1 requires Owner task |