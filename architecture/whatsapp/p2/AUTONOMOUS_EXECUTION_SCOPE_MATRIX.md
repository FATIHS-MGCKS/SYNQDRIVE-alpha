# WBI — Autonomous execution scope matrix

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_FINAL_OWNER_DECISION_CONSOLIDATION_AND_MASTER_PLAN_CERTIFICATION` |
| **Autonomous merge** | **NOT AUTHORIZED** |
| **Autonomous implementation** | **NOT AUTHORIZED** until separate **WBI Owner Plan Admission** operation |
| **Coordinator governance** | [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](../../CURSOR_PROJECTS_COORDINATOR.md) **V1 + V1.1 ACTIVE** |
| **Default** | All cells below are **planning contract**; Coordinator/Workers **must not** execute writes until admission flips |

## 0. Global rules (all phases)

| Rule | Allowed | Forbidden |
|------|---------|-----------|
| **P2 plan PR** | `architecture/whatsapp/p2/**`, ledger/evidence for this planning workstream | Any `backend/src/**` or `frontend/src/**` implementation |
| **Tenant isolation** | Org-scoped queries; fail-closed routing | Hardcoded org/phone IDs; cross-tenant fallback |
| **Billing authority** | Read/consume `addon.whatsapp` via resolver | Catalog/pricebook mutations without Billing admission |
| **CC authority** | Coordinated writes per CC-01/CC-02 gates | Unilateral CC canonical schema changes |
| **Production** | Read-only VPS audit when explicitly scoped | Deploy, Meta BM mutation, `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED` self-grant |
| **Merge** | Owner merge of docs PRs | Coordinator autonomous merge of WBI implementation PRs (**DENIED**) |
| **AI / LLM** | NOOP ports, policy tests | Mistral/LLM SDK in `whatsapp/` module graph |
| **DIMO / unrelated** | — | Scope creep into unrelated modules |

## 1. Per-phase path matrix

Legend: **A** = allowed when phase admitted · **F** = forbidden · **C** = coordinated (foreign workstream sign-off) · **—** = no change expected

| Path | WBI-P3 | WBI-P4 | WBI-P5 | WBI-P6 | WBI-P7 | WBI-P8 | WBI-P9 | WBI-P10 | WBI-P11 | WBI-P12 | WBI-P13 | WBI-RELEASE |
|------|----|----|----|----|----|----|----|-----|-----|-----|-----|---------|
| `architecture/whatsapp/**` | A | A | A | A | A | A | A | A | A | A | A | A (evidence only) |
| `backend/src/modules/whatsapp/**` | A | A | A | A | A | A | A | A | A | A | A | F |
| `backend/src/modules/communication/**` | C | F | C | F | F | F | C | C | C | C | F | F |
| `backend/src/modules/communication/adapters/whatsapp/**` | C | C | C | C | F | F | C | C | C | F | F | F |
| `backend/src/modules/bookings/whatsapp-booking-operational-read/**` | F | F | F | F | F | F | F | F | C | F | F | F |
| `backend/src/modules/billing/**` | F | C (read) | C (read) | F | F | F | F | F | F | C (read) | F | F |
| `backend/src/modules/ai/**` | F | F | F | F | F | F | F | F | F | F | F | F |
| `backend/prisma/schema.prisma` (WA tables) | C | A | F | A | A | A | C | C | C | F | C | F (deploy pipeline only) |
| `backend/prisma/migrations/**` (WA) | C | A | F | A | A | A | C | C | C | F | C | F |
| `frontend/src/rental/components/whatsapp/**` | F | F | F | F | A | A | A | A | F | A | F | F |
| `frontend/src/rental/components/communication-center/**` | F | F | C | F | C | F | C | C | C | A | F | F |
| `frontend/src/master/**` (integrations) | F | F | F | F | F | A | F | F | F | A | F | F |
| `frontend/src/i18n/**` (9 locales) | F | F | F | F | F | C | C | C | F | A | F | F |
| `architecture/billing-saas/**` | F | F | F | F | F | F | F | F | F | F | F | F |
| `architecture/communication/**` | F | F | F | F | F | F | F | C | C | F | F | F |
| `architecture/merge-orchestration-infrastructure/**` | F | F | F | F | F | F | F | F | F | F | F | F |
| Production Meta / Hostinger | F | C | F | F | F | C | C | F | F | F | F | C (Owner only) |

## 2. Phase-specific forbidden highlights

| Phase | Must not |
|-------|----------|
| **WBI-P3** | Production webhook URL changes; guess tenant on duplicate IDs; promote `AUTHORITY_ACTIVE` |
| **WBI-P4** | Per-org verify URLs as sole path; cross-tenant credential fallback; Billing catalog mutation |
| **WBI-P5** | Blind resend on uncertain acceptance; new paid queue infrastructure |
| **WBI-P6** | BSP default; live App Review mutations without Owner; MCP in runtime |
| **WBI-P7** | Second inbox; indefinite dual-write; **default-on** CC projection without **CC-01** |
| **WBI-P8** | Hardcoded UI strings; EN/DE-only surfaces; second inbox route |
| **WBI-P9** | Sync-blocking media in request thread |
| **WBI-P10** | LLM SDK in WBI graph; auto-send when automation **OFF** |
| **WBI-P11** | Competing SIP/WebRTC stack inside WBI |
| **WBI-P12** | Stripe/pricebook mutation; meter emission before **BILL-03**; invent commercial amounts |
| **WBI-P13** | Claim **PRODUCTION_VERIFIED** or ISO certification |
| **WBI-RELEASE** | Agent-deploy or Meta cutover without explicit Owner instruction |

## 3. Foreign producer gates (autonomous hold)

| Gate ID | Blocks phases | Coordinator action |
|---------|---------------|---------------------|
| **CC-01** | **WBI-P7** default-on projection | Subscribe to CC producer evidence; **HOLD** default-on **WBI-P7** merge |
| **CC-02** | **WBI-P10** quick-action decoupling | Same PR as CC or signed coordination note |
| **BILL-02/03** | **WBI-P4** entitlement; **WBI-P12** meters only | Billing admission for meter schema |
| **BILL-04** | **WBI-P12** commercial values | Owner + Billing numerics — not autonomous |
| **VAI-02** | Calling features outside register | Out of WBI-P3–P13 unless scope amendment |
| **AI-02** | Mistral IC | Never blocks non-AI paths |

## 4. Post-admission autonomous execution (future — inactive)

When a future Owner Plan Admission explicitly sets `WBI_AUTONOMOUS_EXECUTION_ACTIVE=YES` (not granted by P2):

| Coordinator **MAY** | Coordinator **MUST NOT** |
|---------------------|--------------------------|
| Open phase branches `cursor/wbi-p{n}-*-9201` from admitted `main` | Merge without exact-head CI |
| Delegate Workers with full `AGENTS.md` + module authority reads | Bypass P3→P4 security ordering |
| Repair CI within declared write scope | Mutate forbidden paths in §1 |
| Append module + platform ledgers | Self-approve OD amendments |
| Escalate security subagent on P3/P4/P6 | Deploy or Meta mutations |

**This P2 deliverable does not activate the right column or grant autonomous merge.**

## 5. PR body requirements (implementation phases)

Each admitted phase PR must declare:

1. Phase ID (e.g. `WBI-P6`)
2. Write-scope rows from §1 with justification
3. OD-WBI-001–007 impact list
4. Foreign gate status (CC-01, CC-02, BILL-*)
5. Flags added/changed
6. Tests run + acceptance IDs from [`PER_PHASE_ACCEPTANCE_CONTRACTS.md`](PER_PHASE_ACCEPTANCE_CONTRACTS.md)
7. `ARCHITECTURE_GOVERNANCE` block

## 6. Traceability

Write ownership preview originated in [`../p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md`](../p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md) §10; expanded here for P3–P13 execution.