# VAI P2 — Phase and subphase execution matrix

**PLAN_STATUS:** DRAFT_NON_ADMITTED  
**Phases:** 10 · **Subphases:** 50  
**Autonomy legend:** `AUTO` · `AUTO+GATE` · `OWNER`

Measurable exit: each subphase requires linked tests/artifacts in [`TEST_AND_CERTIFICATION_MATRIX.md`](TEST_AND_CERTIFICATION_MATRIX.md).

## VAI-P2-PH-A — Foundation

| Subphase | Title | Owner refs | Entry | Exit (evidence) | Autonomy | Gates |
|----------|-------|------------|-------|-----------------|----------|-------|
| A-01 | `addon.voice_agent` enforcement plane | ODC-003, F-P1-001 | Plan admitted; **A** complete | HTTP+MCP+webhook deny without entitlement; `test:voice:security` green | AUTO+GATE | — |
| A-02 | Org-scoping characterization fix | F-P1-003 | A-01 | `org-scoping.voice.characterization` 12/12 pass | AUTO | — |
| A-03 | COL-06 booking read port + write inventory | COL-06, ODC-007 | A-01 | Port-only booking reads documented; write paths mapped to Rental services | AUTO | — |
| A-04 | COL-03 unified webhook audit design | COL-03, F-P2-001 | A-01 | Migration spec + rollback; no prod migration | AUTO | — |
| A-05 | Voice-dedicated CI workflow | F-P1-004 | A-01; **plan admission (B) does not require A-05** | Workflow triggers on `**/voice-*` paths; manifest registered; **P2B.5 remains authoritative** until Voice workflow proven | AUTO+GATE | MOI CI policy; **non-circular** bootstrap (admit plan before Voice CI exists) |

## VAI-P2-PH-B — Provider infrastructure

| Subphase | Title | Owner refs | Entry | Exit | Autonomy | Gates |
|----------|-------|------------|-------|------|----------|-------|
| B-01 | Webhook ingest fail-closed | F-P0-003, F-P2-011 | A-05 | Signature/env matrix tests; ingestion flag documented | AUTO+GATE | DEFERRAL-01 for prod enable |
| B-02 | ElevenLabs adapter SSOT | COL-04, F-P2-002 | B-01 | Legacy EL service deprecation plan + tests on adapter | AUTO | — |
| B-03 | TwiML bridge replacement | ODC-001 F+, F-P2-003 | B-02 | Single-path routing design; no dual processing test | AUTO+GATE | RO-VAI-03; **non-prod/staging only**; no billable prod mutation |
| B-04 | Provisioning staging matrix | F-P1-005 | B-01 | Staging matrix covers misconfig cases; no live provision | AUTO+GATE | Staging/sandbox only; **no** live provider provisioning |
| B-05 | Per-number routing authority (design) | ODC-001 | B-03,B-04 | Routing registry model; staging cutover drills; rollback runbook | AUTO+GATE | RO-VAI-03; **non-binding** prod topology |

## VAI-P2-PH-C — Master Admin Control Center

| Subphase | Title | Owner refs | Entry | Exit | Autonomy | Gates |
|----------|-------|------------|-------|------|----------|-------|
| C-01 | Voice Infrastructure IA | ODC-004, F-P3-002 | A-05; **DEFERRAL-06 baseline evidence closed** (RO-VAI-05 authorized staging screenshots — **not** repo/Figma-only) | Nav + routes per `MASTER_ADMIN_VOICE_CONTROL_CENTER`; desktop/mobile shells | AUTO+GATE | Master redesign **implementation admission**; baseline ≠ target sign-off |
| C-02 | Ops domains (providers, numbers, agents, orgs) | ODC-004 | C-01 (inherits DEFERRAL-06 baseline) | API wiring to control-plane; loading/error states | AUTO+GATE | MFA for secrets |
| C-03 | Commercial dual-entry Pricebook | COM-11, OR-CR-03 | C-01, D-01 design | Voice Commercial tab uses canonical Pricebook editor component | AUTO | No new SKU authority |
| C-04 | Security, privacy, diagnostics, Test Center | ODC-004,006, COM-13 | C-02 (DEFERRAL-06 baseline via **C-01**) | Surfaces present; recording default off in UX copy (i18n) | AUTO+GATE | Legal params TBD; redesign scope gated at **C-01** |
| C-05 | Master Playwright + visual pack | DEFERRAL-06 target, RO-VAI-05 | C-04 | Playwright suite; **target** UX acceptance; sanitized screenshots (not in git secrets) | AUTO+GATE | RO-VAI-05 **required** for exit; baseline screenshots are **not** completion proof |

## VAI-P2-PH-D — Commercial & Billing

| Subphase | Title | Owner refs | Entry | Exit | Autonomy | Gates |
|----------|-------|------------|-------|------|----------|-------|
| D-01 | Entitlement + subscription contracts | ODC-003,005, F-P2-009 | A-01 | Resolver uses Billing SSOT; Voice ledger reconcile-only doc enforced in code review | AUTO+GATE | Billing WS review |
| D-02 | Regular EUR 0 vs trial separation | COM-01 D+, OR-CR-02 | D-01 | Two commercial concepts in API+UI; no auto paid conversion | AUTO | — |
| D-03 | Budget reservation hard limits | COM-04, COM-13 | D-01 | Atomic reservation tests; block at hard limit | AUTO+GATE | — |
| D-04 | Metering increments + reconciliation | COM-09 | D-01 | Usage events → Billing reconciliation job contract tests | AUTO | — |
| D-05 | Paid package + Stripe mapping impl | DEFERRAL-05, OR-CR-01 | D-01..04; **DEFERRAL-05 closed**; **RO-VAI-04** explicit authorization | Pricebook SKUs wired to verified mapping; Stripe **TEST** only until separate LIVE Owner arm | AUTO+GATE | **DEFERRAL-05 REQ before D-05 admission** (paid commercial implementation); no LIVE charges; Billing/Pricebook SSOT |

## VAI-P2-PH-E — Communication Center & org self-service

| Subphase | Title | Owner refs | Entry | Exit | Autonomy | Gates |
|----------|-------|------------|-------|------|----------|-------|
| E-01 | CC voice channel inactive state | COM-07 B++ | B-01, D-02 | Route `communication-center` → voice pane; package display | AUTO | — |
| E-02 | Canonical billing dialog flows | COM-07 | **Free:** E-01 + D-02. **Paid checkout impl:** **D-05** exit + **DEFERRAL-05** + **RO-VAI-04** | Free booking without Stripe; paid checkout **implementation** exit blocked until verified Billing/Pricebook mapping + gates | AUTO+GATE | Free path autonomous; paid path **blocked** until D-05 + DEFERRAL-05; no LIVE Stripe |
| E-03 | Resumable onboarding wizard | COM-07, ODC-008 | E-02 | Wizard state persisted; 9-locale keys | AUTO | `i18n:check` |
| E-04 | Activated org experience | COM-07,008 | E-03 | Overview, history, config, test center linked | AUTO | — |
| E-05 | Lifecycle suspend/reactivate | COM-08 | E-04, D-03 | Config preserved; entitlement reflects suspension | AUTO | — |

## VAI-P2-PH-F — MCP & business tools

| Subphase | Title | Owner refs | Entry | Exit | Autonomy | Gates |
|----------|-------|------------|-------|------|----------|-------|
| F-01 | Tool registry + schemas | ODC-007 | A-03, E-03 | Each tool: id, owner, risk, audit event defined | AUTO | — |
| F-02 | Read tools + booking port | COL-06 | F-01 | `voice-mcp-tools.booking-port` green | AUTO | — |
| F-03 | Write tools + Rental ports | ODC-007 | F-02 (exit blocked until **G-01**) | Writes require approval; no direct Prisma in MCP; protection limits enforced | AUTO+GATE | Rental DI; **G-01** exit prerequisite |
| F-04 | Caller verification + confirmation | ODC-007 | F-03 | Risk-based confirmation integration tests | AUTO | — |
| F-05 | Future channel tool stubs | — | F-01 | Documented interfaces only; no EMI/WBI impl | AUTO | Out of scope |

## VAI-P2-PH-G — Security, privacy, protection

| Subphase | Title | Owner refs | Entry | Exit | Autonomy | Gates |
|----------|-------|------------|-------|------|----------|-------|
| G-01 | Protection center enforcement | COM-13 | A-01, D-03 | Concurrent/duration/destination limits enforced server-side | AUTO+GATE | — |
| G-02 | Kill switches | ODC-002 | G-01 | Global + org switches tested; fail-closed | AUTO+GATE | — |
| G-03 | Privacy retention defaults | ODC-006 | C-04, E-03 | Recording off default; org bounds within platform | AUTO | Legal review flag |
| G-04 | Trial abuse prevention | COM-02,13 | D-02, G-01 | Abuse scenarios in security suite | AUTO | — |
| G-05 | Prompt injection + tool abuse tests | ODC-007 | F-04 | Negative MCP security suite expanded | AUTO | — |

## VAI-P2-PH-H — Analytics & operations

| Subphase | Title | Owner refs | Entry | Exit | Autonomy | Gates |
|----------|-------|------------|-------|------|----------|-------|
| H-01 | Voice Financial Analytics Center | COM-12 | D-04, C-03 | Estimated vs reconciled views; revenue from Billing only | AUTO | — |
| H-02 | Provider cost breakdown | COM-12 | H-01 | Twilio/EL cost dimensions; no duplicate MRR | AUTO | — |
| H-03 | Reconciliation alerting | COM-09 | D-04 | Alerts on reconciliation failure paths | AUTO | — |
| H-04 | Provider health integration | ODC-004 | B-01, H-03 | Health widgets in Master overview | AUTO | — |
| H-05 | Export, reporting cadence, ops runbooks | COM-12, ODC-004 | H-02, H-04 | CSV export contract tests; daily/monthly/yearly views; incident runbook links | AUTO+GATE | No duplicate Billing revenue authority |

## VAI-P2-PH-I — Integration, migration, certification

| Subphase | Title | Owner refs | Entry | Exit | Autonomy | Gates |
|----------|-------|------------|-------|------|----------|-------|
| I-01 | Non-prod schema migrations | A-04 | I entry from B,C,E,F,G | Migrations applied in CI disposable DB | AUTO+GATE | No prod |
| I-02 | Webhook audit migration | COL-03 | A-04, I-01 | Dual-write or cutover tested; rollback documented | AUTO+GATE | DEFERRAL-02 prod |
| I-03 | Provider reconciliation jobs | ODC-001 | B-05 | Drift detection report in staging | AUTO+GATE | RO-VAI-03 |
| I-04 | Non-production topology/PSTN certification | DEFERRAL-03/04, F-P0-001 | I-01, B-04, B-05 | Staging/sandbox matrix; single routing authority per test number | AUTO+GATE | **No** productive PSTN; **no** binding prod topology |
| I-05 | Product certification bundle | All critical ODC | I-04, H-04 | Certification report; exact-head CI; independent review | AUTO+GATE | — |

## VAI-P2-PH-J — Controlled production release

| Subphase | Title | Owner refs | Entry | Exit | Autonomy | Gates |
|----------|-------|------------|-------|------|----------|-------|
| J-01 | Production flag sequencing | ODC-002, DEFERRAL-01 | I-05 | RO-VAI-01 attestation; flag plan approved | OWNER | RO-VAI-01 |
| J-02 | Production data migration | DEFERRAL-02 | J-01, I-02 | RO-VAI-02; migration executed with backup | OWNER | DSRG |
| J-03 | Productive PSTN canary (scoped) | DEFERRAL-04, ODC-001 | J-01, **I-04** | `VAI-OD-PSTN-CANARY`; controlled productive calls; **temporary scoped routing** per number | OWNER | Spend cap; **not** final binding topology; **not** org-by-org rollout |
| J-04 | Final binding topology activation | ODC-001, DEFERRAL-03 | J-03, I-03 | Per-number **production** routing owner switch after PSTN evidence; rollback drill | OWNER | RO-VAI-03; one authority/number; no dual processing |
| J-05 | DSRG release + post-verify | ODC-002 | J-01..04 | Owner deploy authorization; health check; NO-GO lifted only with Owner record | OWNER | General production activation (**F**); DSRG deploy |

## Complete identifier lists

**Phases:** `VAI-P2-PH-A`, `VAI-P2-PH-B`, `VAI-P2-PH-C`, `VAI-P2-PH-D`, `VAI-P2-PH-E`, `VAI-P2-PH-F`, `VAI-P2-PH-G`, `VAI-P2-PH-H`, `VAI-P2-PH-I`, `VAI-P2-PH-J`

**Subphases:** `VAI-P2-PH-{A-J}-{01-05}` (50 total)

## Autonomy summary (derived from matrix — **do not edit counts without re-enumerating rows**)

| Class | Count | Subphase identifiers |
|-------|-------|----------------------|
| AUTONOMOUS (`AUTO`) | **22** | `VAI-P2-PH-A-02`,`A-03`,`A-04`,`B-02`,`C-03`,`D-02`,`D-04`,`E-01`,`E-03`,`E-04`,`E-05`,`F-01`,`F-02`,`F-04`,`F-05`,`G-03`,`G-04`,`G-05`,`H-01`,`H-02`,`H-03`,`H-04` |
| AUTONOMOUS_WITH_HARD_GATES (`AUTO+GATE`) | **23** | `VAI-P2-PH-A-01`,`A-05`,`B-01`,`B-03`,`B-04`,`B-05`,`C-01`,`C-02`,`C-04`,`C-05`,`D-01`,`D-03`,`D-05`,`E-02`,`F-03`,`G-01`,`G-02`,`H-05`,`I-01`,`I-02`,`I-03`,`I-04`,`I-05` |
| OWNER_AUTHORIZATION_REQUIRED (`OWNER`) | **5** | `VAI-P2-PH-J-01`,`J-02`,`J-03`,`J-04`,`J-05` |

**Totals:** 22 + 23 + 5 = **50**

**Autonomy delta (gate consistency seal vs PR #2660):** `C-01` and `C-04` reclassified `AUTO` → `AUTO+GATE` (**24/21/5** → **22/23/5**) for DEFERRAL-06 baseline entry before Master Voice redesign implementation.

## Topology and PSTN sequence (phase J — binding vs canary)

| Stage | Subphase | Environment | Routing authority |
|-------|----------|-------------|-------------------|
| Non-prod topology/PSTN cert | **I-04** | Staging/sandbox | Single owner per test number |
| Productive PSTN canary | **J-03** | Scoped productive | **Temporary** scoped routing for validation only |
| Final binding topology | **J-04** | Production | **Final** per-number owner (F+); after DEFERRAL-04 evidence |
| General production release | **J-05** | Production | Unchanged guardrails; not org-mandatory rollout |

## Subphase partial-order edges (within phases)

These supplement the phase-level graph; they are **not** cycles.

| Dependent | Prerequisite | Rule |
|-----------|--------------|------|
| **F-03** exit | **G-01** | Tool writes cannot certify until protection enforcement is live |
| **C-03** | **D-01** design lock | Commercial UI binds to Billing contracts, not parallel SKU store |
| **C-01..C-04** entry | **DEFERRAL-06 baseline** | Authorized staging evidence before Master redesign implementation (**C-03** Pricebook editor may proceed under **D-01** lock without full IA redesign) |
| **D-05** admission | **DEFERRAL-05** + **RO-VAI-04** | Paid commercial implementation; verified Stripe/Pricebook mapping |
| **E-02** paid exit | **D-05** + **DEFERRAL-05** | Paid checkout cannot bypass mapping gate |
| **I-01** | **B,C,E,F,G** core complete | Join milestone before migration/cert bundle |