# WBI — Phase dependency DAG (P3–P13 + RELEASE)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Implementation** | **NOT AUTHORIZED** |
| **Autonomous merge** | **NOT AUTHORIZED** |
| **Edge legend** | **HARD_BLOCKING** — next phase must not start on `main` until predecessor merged · **SOFT** — parallel dev allowed with declared write-scope isolation · **FOREIGN_PRODUCER_PENDING** — blocked on external workstream deliverable |

## 1. Mermaid DAG

```mermaid
flowchart TB
  P2ADM[WBI-P2 Owner Plan Admission]
  P3[WBI-P3 Security baseline pre-exposure]
  P4[WBI-P4 Central webhook gateway]
  P5[WBI-P5 Entitlement and IAM]
  P6[WBI-P6 Resilient async messaging]
  P7[WBI-P7 Multi-number tenancy]
  P8[WBI-P8 Embedded Signup credentials]
  P9[WBI-P9 Templates media interactive]
  P10[WBI-P10 CC projection and legacy sunset]
  P11[WBI-P11 Automation hygiene AI boundary]
  P12[WBI-P12 Operator UX and i18n]
  P13[WBI-P13 Repository certification]
  REL[WBI-RELEASE Production cutover]

  CC01[[CC-01 Canonical CC APIs]]
  CC02[[CC-02 Quick action decoupling]]
  BILL03[[BILL-03 Meter schema admission]]

  P2ADM --> P3
  P3 -->|HARD_BLOCKING| P4
  P3 -->|SOFT| P5
  P4 -->|HARD_BLOCKING| P6
  P5 -->|HARD_BLOCKING| P6
  P4 -->|HARD_BLOCKING| P7
  P6 -->|HARD_BLOCKING| P7
  P4 -->|HARD_BLOCKING| P8
  P5 -->|HARD_BLOCKING| P8
  P7 -->|HARD_BLOCKING| P8
  P6 -->|HARD_BLOCKING| P9
  P8 -->|HARD_BLOCKING| P9
  P6 -->|HARD_BLOCKING| P10
  P7 -->|HARD_BLOCKING| P10
  P10 -.->|FOREIGN_PRODUCER_PENDING| CC01
  P11 -.->|FOREIGN_PRODUCER_PENDING| CC02
  P6 -->|HARD_BLOCKING| P11
  P10 -->|SOFT| P11
  P4 -->|SOFT| P12
  P6 -->|SOFT| P12
  P8 -->|SOFT| P12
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
  P6 -.->|SOFT| BILL03
  P13 -->|HARD_BLOCKING| REL
```

## 2. Edge catalog

| From | To | Type | Rationale |
|------|-----|------|-----------|
| P2 admission | P3 | HARD_BLOCKING | No implementation without Owner Plan Admission |
| P3 | P4 | HARD_BLOCKING | Security/secrets before exposed webhook ingress (OD-006) |
| P4 | P6 | HARD_BLOCKING | Durable intake before async outbound/inbound pipeline |
| P5 | P6 | HARD_BLOCKING | Workers must enforce entitlement (OD-002) |
| P4 | P7 | HARD_BLOCKING | Unique routing before multi-number migration |
| P6 | P7 | HARD_BLOCKING | Async pipeline before conversation binding at scale |
| P4 | P8 | HARD_BLOCKING | Subscription targets central gateway URL |
| P7 | P8 | HARD_BLOCKING | Per-number credential custody (OD-001) |
| P8 | P9 | HARD_BLOCKING | Stable credentials before template Graph depth |
| P6 | P9 | HARD_BLOCKING | Media/template sends through async dispatch |
| P6 | P10 | HARD_BLOCKING | Reconcile + durable events before CC cutover |
| P7 | P10 | HARD_BLOCKING | CC filters require number model |
| CC-01 | P10 | FOREIGN_PRODUCER_PENDING | OD-WBI-005 default-on gated on CC producer |
| CC-02 | P11 | FOREIGN_PRODUCER_PENDING | Quick action executor decoupling |
| P10 | P11 | SOFT | Automation can follow CC paths if CC-02 satisfied earlier |
| P4/P6/P8 | P12 | SOFT | UX ships as APIs land; i18n can trail APIs within phase |
| P13 | RELEASE | HARD_BLOCKING | Repository certification before deploy operation |
| P6 | BILL-03 | SOFT | Meter emission after dispatch acceptance |

## 3. Critical path

Longest **HARD_BLOCKING** chain to repository certification:

```text
P2 Admission → P3 → P4 → P6 → P7 → P8 → P9 → P10 (wait CC-01) → P13 → RELEASE
```

**Calendar-neutral characterization:** The path is **sequential-heavy** through P4→P6→P7→P8; CC foreign gate on P10 often dominates calendar risk when Communication Center producer milestone slips.

**Production exposure critical path** (first Meta subscription):

```text
P3 → P4 → (soak) → P5 → P8 → RELEASE
```

P4 must merge before any production webhook URL points at SynqDrive. P5 must merge before widening entitled outbound traffic.

## 4. Parallel execution matrix

| Group | Phases / tracks | Serialize when |
|-------|-----------------|----------------|
| **G-SEC** | P3 internal hardening ∥ P5 guard design (docs/tests only) | Same `whatsapp.controller` / webhook files |
| **G-CORE** | P6 worker packages ∥ P9 template parser (non-overlapping files) | Shared dispatch schema migration |
| **G-FE** | P12 i18n batches ∥ P8 wizard backend | Same React component files |
| **G-CC** | P10 projection ∥ Communication Center inbox PRs | Same `communication` module DTO or thread ID contract |
| **G-BILL** | BILL-03 meter design ∥ P6 worker (mocks only) | Billing schema migration without coordination |
| **G-DOCS** | Authority ledger updates per PR | Always same PR as code for substantive changes |

**Prisma migration rule:** Only one active WBI migration PR touching `schema.prisma` WhatsApp tables at a time unless explicitly coordinated in PR body (collision protocol: **HOLD** until rebase).

## 5. Resumption rules

| Situation | Action |
|-----------|--------|
| Phase PR **OPEN**, CI failing | Fix within phase write scope; do not start next HARD predecessor |
| Phase **MERGED**, successor **BLOCKED** on foreign gate | Record `DEPENDENCY_HOLD` in `architecture/whatsapp` progress evidence; resume when foreign producer **VERIFIED** or Owner waiver documented |
| `main` drift / rebase conflict | Coordinator rebases phase branch; re-run exact-head CI before merge — **no** autonomous merge |
| Partial P12 UX merged | Resume remaining P12 tasks; P13 entry requires explicit checklist in acceptance contract |
| Production incident during soak | **RELEASE** rollback per [`../p1/MIGRATION_CUTOVER_STRATEGY.md`](../p1/MIGRATION_CUTOVER_STRATEGY.md) §11; do not skip P3/P4 to hotfix without security review |
| Agent session ends mid-phase | Next session **must** read this DAG + [`IMPLEMENTATION_PHASE_REGISTER.md`](IMPLEMENTATION_PHASE_REGISTER.md) + live GitHub merge state (Coordinator §17 liveness) |

## 6. Security-before-exposure invariant

No edge may bypass **P3 → P4** for:

- Production Meta webhook subscription changes
- Public route additions on webhook controllers without gateway review
- Removing HMAC or verify token requirements

**SOFT** edges must not be interpreted as permission to expose insecure interim endpoints to the public internet.

## 7. Traceability

Sequencing aligns with [`../p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md`](../p1/CROSS_WORKSTREAM_DEPENDENCY_REGISTER.md) §11 and [`../p1/MIGRATION_CUTOVER_STRATEGY.md`](../p1/MIGRATION_CUTOVER_STRATEGY.md) phase map (P1 phases 1–8 map into WBI-P3–P13).