# PRS — implementation unit register

**Total units:** **57** (P3: 12, P4: 8, P5: 9, P6: 11, P7: 7, P8: 6, P9: 4 readiness-only)  
**Proposed implementation PRs:** **~22–28** (units may pair when transactional boundaries allow)

Columns: **ID** | **Phase** | **Objective** | **Write scope (primary paths)** | **Owner OD** | **Merge proposal**

## PRS-P3 — Backend foundation

| ID | Objective | Write scope | OD | Merge |
|----|-----------|-------------|-----|-------|
| PRS-U-P3-001 | Prisma canonical prospect + research snapshot models | `backend/prisma/schema.prisma`, migration | 001,003 | Autonomous after gates |
| PRS-U-P3-002 | Legacy row mapping + backfill job (dry-run) | migration SQL, `prospects.service` | 001,013 | Autonomous |
| PRS-U-P3-003 | DTOs + validation pipes for list/detail/write | `backend/src/modules/prospects/dto/*` | 008,019 | Autonomous |
| PRS-U-P3-004 | Paginated list/detail/create/update/delete | `prospects.controller.ts`, `prospects.service.ts` | 001,005 | Autonomous |
| PRS-U-P3-005 | IAM permission slugs + guards coordination | prospects module + **IAM authority PR** consumer | 008,012 | Autonomous |
| PRS-U-P3-006 | MFA step-up alignment with MA catalog policy | controller metadata, specs | 019 | Autonomous |
| PRS-U-P3-007 | Audit + activity log parity | `activity-log/*`, prospects audit | 019 | Autonomous |
| PRS-U-P3-008 | Contacts/locations sub-resources API | prospects module | 006 | Autonomous |
| PRS-U-P3-009 | Research snapshot storage API (read/write rules) | prospects module | 002,003 | Autonomous |
| PRS-U-P3-010 | Disposable PG integration tests (CRUD) | `*.postgres.integration.spec.ts` | 019 | Autonomous |
| PRS-U-P3-011 | Remove unsafe `convertToOrganization` direct prisma | service refactor stub → P7 | 007,014 | Autonomous |
| PRS-U-P3-012 | Module authority + API_CONTRACT reconciliation | `architecture/prospects/*` | 019 | Autonomous |

## PRS-P4 — CSV & entity resolution

| ID | Objective | Write scope | OD | Merge |
|----|-----------|-------------|-----|-------|
| PRS-U-P4-001 | Empty template download endpoint | prospects controller | 002 | Autonomous |
| PRS-U-P4-002 | CSV parser + 46-col validator integration | ingest service, `validate-research-csv-contract.sh` CI | 002 | Autonomous |
| PRS-U-P4-003 | Preview endpoint (no mutation) | prospects import preview | 002,014 | Autonomous |
| PRS-U-P4-004 | Deterministic entity resolution engine | `entity-resolution` util/service | 013 | Autonomous |
| PRS-U-P4-005 | Confirm import transaction + per-row report | import service | 014 | Autonomous |
| PRS-U-P4-006 | Export research CSV + formula injection safety | export service | 002 | Autonomous |
| PRS-U-P4-007 | Import history + idempotency keys | prisma + service | 014 | Autonomous |
| PRS-U-P4-008 | PG round-trip tests (import/export/re-import) | integration specs | 019 | Autonomous |

## PRS-P5 — MA UI & geographic

| ID | Objective | Write scope | OD | Merge |
|----|-----------|-------------|-----|-------|
| PRS-U-P5-001 | Wire list/pagination to API | `ProspectsView.tsx`, `api.ts` types | 001,005 | Autonomous |
| PRS-U-P5-002 | Detail route `prospectId` deep link | `App.tsx`, prospects views | 006 | Autonomous |
| PRS-U-P5-003 | Quick View drawer (real data) | components | 006 | Autonomous |
| PRS-U-P5-004 | Remove mock import/AI timers | ProspectsView | 001 | Autonomous |
| PRS-U-P5-005 | Import UI + file picker + preview | prospects UI | 002 | Autonomous |
| PRS-U-P5-006 | Nine-locale copy for prospects surfaces | `frontend/src/i18n/*` | 008 | Autonomous |
| PRS-U-P5-007 | Geographic map (real coordinates) | map component + API | 017 | Autonomous |
| PRS-U-P5-008 | Geocode cache policy (OP-014) | backend geocode job | 017 | Autonomous |
| PRS-U-P5-009 | Playwright MA prospects smoke | e2e specs | 019 | Autonomous |

## PRS-P6 — Mistral, scoring, lifecycle, tasks

| ID | Objective | Write scope | OD | Merge |
|----|-----------|-------------|-----|-------|
| PRS-U-P6-001 | PRS budget ledger (EUR 30/mo) | new `prs-ai-budget` service + prisma | 004,018 | Autonomous |
| PRS-U-P6-002 | BullMQ `prospects.ai.research` processor | workers module | 012,020 | Autonomous |
| PRS-U-P6-003 | Mistral research job (existing prospect only) | uses `LlmGatewayService` | 004,018 | Autonomous |
| PRS-U-P6-004 | Human review + apply proposals (no auto-mutate) | API + UI hooks | 004,010 | Autonomous |
| PRS-U-P6-005 | OP-002 bounded runtime verification harness | evidence + gated test | 004 | Autonomous |
| PRS-U-P6-006 | Lead score v1.1 deterministic calculator | scoring service | 015 | Autonomous |
| PRS-U-P6-007 | Acquisition lifecycle FSM + history | lifecycle service | 005,012 | Autonomous |
| PRS-U-P6-008 | Activities/tasks persistence + queries | tasks module coordination | 016 | Autonomous |
| PRS-U-P6-009 | AI security test suite (injection/SSRF/scope) | security specs | 009,019 | Autonomous |
| PRS-U-P6-010 | Batch admission (max 25) + cost reservation | job admission | OP-005 | Autonomous |
| PRS-U-P6-011 | Assisted drafts (no send) | UI + API | 010 | Autonomous |

## PRS-P7 — Conversion & manual compliance

| ID | Objective | Write scope | OD | Merge |
|----|-----------|-------------|-----|-------|
| PRS-U-P7-001 | Organizations conversion saga | prospects + org **consumer** | 007,014 | Autonomous |
| PRS-U-P7-002 | Duplicate prevention via Org API | integration | 013,007 | Autonomous **or HOLD** until PRS-AF-004 |
| PRS-U-P7-003 | Catalog + billing confirmation gates | read-only ports | 007 | Autonomous |
| PRS-U-P7-004 | Manual compliance records UI | compliance subviews | 010, OP-012 | Autonomous |
| PRS-U-P7-005 | Retention policy hooks (no legal periods) | retention jobs | 011, OP-009 | Autonomous |
| PRS-U-P7-006 | Users/invites handoff (no auto-invite) | conversion flow | 007 | Autonomous |
| PRS-U-P7-007 | Conversion idempotency + partial failure recovery | saga tests | 014 | Autonomous |

## PRS-P8 — Certification

| ID | Objective | Write scope | OD | Merge |
|----|-----------|-------------|-----|-------|
| PRS-U-P8-001 | Close P0 F-001…F-023 evidence rows | evidence docs | 019 | Autonomous |
| PRS-U-P8-002 | DV-001…003 engineering execution | CI suites | 019 | Autonomous |
| PRS-U-P8-003 | Cross-module regression pack | CI | 019 | Autonomous |
| PRS-U-P8-004 | Performance thresholds (OP-015) | load smoke | 019 | Autonomous |
| PRS-U-P8-005 | Independent final certification review | evidence | 019 | **Owner attestation** |
| PRS-U-P8-006 | Registry promotion evidence (not promotion itself) | authority updates | 019 | Autonomous |

## PRS-P9 — Production readiness (docs only)

| ID | Objective | Write scope | OD | Merge |
|----|-----------|-------------|-----|-------|
| PRS-U-P9-001 | Production baseline checklist | architecture evidence | OP-016 | Owner |
| PRS-U-P9-002 | Migration cutover options paper | architecture | OP-016 | Owner |
| PRS-U-P9-003 | Monitoring/alerting plan | architecture | 019 | Owner |
| PRS-U-P9-004 | Legal/feature activation gate matrix | architecture | OP-009–011 | Owner |