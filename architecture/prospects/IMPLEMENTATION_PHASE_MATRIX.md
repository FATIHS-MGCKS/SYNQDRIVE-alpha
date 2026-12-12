# PRS — implementation phase matrix (P3–P9)

| Phase | ID | Entry gate | Primary deliverables | Exit gate (evidence) | Proposed autonomous merge |
|-------|-----|------------|----------------------|------------------------|---------------------------|
| **Plan** | P2 | P1 merged; planning mandate | This plan bundle | P2 PR CI + independent plan review | **Owner merge only** |
| **Backend foundation** | P3 | P2 **Owner plan admission** | Canonical schema, APIs, IAM hooks, audit, legacy migration v1 | PG integration tests; registry validator; exact-head CI | After admission + gates |
| **CSV & resolution** | P4 | P3 merged | Template, parse, preview, confirm import, export, entity resolution | CSV validator + round-trip PG tests | After admission + gates |
| **MA UI & geo** | P5 | P3 merged (P4 parallel where safe) | Real list/detail, i18n, map, import UI | Playwright MA + i18n check | After admission + gates |
| **AI & operations** | P6 | P3 + P4 (research needs identity) | Mistral jobs, budget, scoring, lifecycle, tasks | AI security suite + budget tests; OP-002 verification sub-gate | After admission + gates |
| **Conversion & compliance** | P7 | P3 + Organizations API coord | Conversion saga, manual compliance UX, retention hooks | Cross-module tests; org duplicate API or documented hold | After admission + gates |
| **Certification** | P8 | P5–P7 feature-complete per matrix | Full traceability closure, regression | Certification matrix PASS (engineering scope) | After admission + gates |
| **Production readiness** | P9 | P8 certified (engineering) | Runbooks, cutover options, monitoring plan | **Owner production admission** separate | **Owner only** |

## Parallelism notes

- **P4** CSV backend can start after P3-S2 (core tables) without waiting for full P3 IAM matrix.
- **P5** FE list/detail blocked on P3 list API + DTO stability.
- **P6** Mistral batch blocked on P3 prospect identity + P4 import idempotency for research snapshots.
- **P7** conversion blocked on **PRS-AF-004** producer milestone or explicit Owner coordination waiver.