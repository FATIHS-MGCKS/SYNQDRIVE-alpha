# WBI P2 — Technical Parameter Register

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN_AND_TERMINAL_CERTIFICATION` |
| **Phase** | P2 — classification reconciliation |
| **Predecessor** | [`p1/OPEN_PARAMETERS_REGISTER.md`](../p1/OPEN_PARAMETERS_REGISTER.md) |
| **Commercial parameters** | [`COMMERCIAL_OWNER_DECISION_CANDIDATE_REGISTER.md`](COMMERCIAL_OWNER_DECISION_CANDIDATE_REGISTER.md) only |

## Classification legend

| Class | Meaning | Who may set at implementation |
|-------|---------|--------------------------------|
| **BINDING** | Fixed by approved Owner decision or P1 contract; change requires Owner or authority amendment | Owner / architecture change record |
| **TECHNICALLY_TUNABLE** | Engineering default in admitted plan or env; safe within compliance bounds | Coordinator + WBI implementer in admitted PR |
| **OWNER_COMMERCIAL** | Material commercial shape; not a numeric price | Owner + Billing (candidates register) |
| **DISCOVERABLE** | Already in code/config; document, do not fork | Match repo at implementation SHA |
| **DEFERRED** | Named in P1 but implementation name/owner differs — reconcile at phase start |

**No invented prices** anywhere in this register.

---

## WBI-PARAM-001 — Graph API version

| Field | Value |
|-------|-------|
| **P1 default** | `v21.0` minimum |
| **P2 class** | **TECHNICALLY_TUNABLE** |
| **Binding constraint** | OD-WBI-003 — direct Meta Cloud API; quarterly deprecation review |
| **Blocked by** | Meta deprecation notices |
| **Implementation phase** | WBI-P6 / provider module |
| **Evidence** | [`p1/META_PROVIDER_CONTRACT.md`](../p1/META_PROVIDER_CONTRACT.md) |

---

## WBI-PARAM-002 — Webhook raw payload retention

| Field | Value |
|-------|-------|
| **Owner decision** | **MINIMIZATION APPROVED** — [`decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md`](../decisions/WBI_COMMERCIAL_AND_PARAMETER_OWNER_DECISION_REGISTER.md) |
| **P1 default** | 90 days hot — **not** approved as binding retention period |
| **P2 class** | **BINDING_OWNER_REQUIREMENT** + **COMPLIANCE_APPROVAL_REQUIRED** for concrete durations |
| **Binding constraint** | Data minimization; separate from CC conversation retention |
| **Blocked by** | Compliance-approved retention schedule before production purge ON |
| **Implementation phase** | WBI-P4 intake + WBI-P13 compliance jobs |

---

## WBI-PARAM-003 — Outbound reconcile sweep interval

| Field | Value |
|-------|-------|
| **P1 default** | 5 minutes |
| **P2 class** | **TECHNICALLY_TUNABLE** |
| **Binding constraint** | OD-WBI-007 — uncertain dispatch reconciliation |
| **Blocked by** | Ops load / Meta rate limits |
| **Implementation phase** | WBI-P5 |

---

## WBI-PARAM-004 — Max outbound retry attempts

| Field | Value |
|-------|-------|
| **P1 default** | 8 (classified errors) |
| **P2 class** | **TECHNICALLY_TUNABLE** |
| **Binding constraint** | OD-WBI-007 error taxonomy |
| **Blocked by** | Provider rate limits |
| **Implementation phase** | WBI-P5 |

---

## WBI-PARAM-005 — BullMQ job timeout (Graph batch)

| Field | Value |
|-------|-------|
| **P1 default** | 120s per Graph call batch |
| **P2 class** | **TECHNICALLY_TUNABLE** |
| **Binding constraint** | Async messaging architecture (OD-WBI-007) |
| **Blocked by** | Meta SLA / worker infra |
| **Implementation phase** | WBI-P5 |

---

## WBI-PARAM-006 — DLQ replay batch size

| Field | Value |
|-------|-------|
| **P1 default** | 50 |
| **P2 class** | **TECHNICALLY_TUNABLE** |
| **Binding constraint** | Operator UX + audit (OD-WBI-007) |
| **Blocked by** | IAM roles for replay (see PARAM-iam below) |
| **Implementation phase** | WBI-P5 |

---

## WBI-PARAM-007 — CC projection feature flag

| Field | Value |
|-------|-------|
| **P1 name** | `WBI_CC_PROJECTION_V1` (logical) |
| **P2 class** | **DEFERRED** → **DISCOVERABLE** env contract |
| **Repo source (main @ 152c38c53)** | `COMMUNICATION_PROJECTION_RUNTIME_FLAG`, `COMMUNICATION_CENTER_WHATSAPP_PROJECTION_ENABLED`, `COMMUNICATION_CENTER_PROJECTION_ORG_ALLOWLIST` — [`p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md`](../p1/COMMUNICATION_CENTER_INTEGRATION_AND_MIGRATION.md) §3 |
| **Binding constraint** | OD-WBI-005 B→A — default **off** until CC-01 certified |
| **Blocked by** | CC producer gate (CC-01) |
| **Implementation phase** | WBI-P7 |
| **Coordinator rule** | Do not introduce competing flag name without CC coordinated PR |

---

## WBI-PARAM-008 — Global credential fallback

| Field | Value |
|-------|-------|
| **Owner decision** | **DISABLED APPROVED** — no legacy fallback window |
| **P2 class** | **BINDING_OWNER_REQUIREMENT** |
| **Binding source** | OD-WBI-001 B+; WBI-OD-COMM register PARAM-008 |
| **Implementation phase** | WBI-P3 migration + WBI-P4/WBI-P6 custody |
| **Notes** | Platform app credentials for verify/OAuth only — never bypass tenant auth |

---

## WBI-PARAM-009 — Automation default per org

| Field | Value |
|-------|-------|
| **P1 default** | `OFF` |
| **P2 class** | **BINDING** |
| **Binding source** | OD-WBI-004 A+ — manual first, optional rule-based automation |
| **Blocked by** | CC-02 for marketing rename only |
| **Implementation phase** | WBI-P7 / WBI-P10 |
| **Notes** | Org may opt in; platform must not default auto-send |

---

## WBI-PARAM-010 — i18n key prefix

| Field | Value |
|-------|-------|
| **P1 default** | `communication.whatsapp.*` |
| **P2 class** | **BINDING** (platform i18n) |
| **Binding source** | Nine-locale rule; FEUX registry |
| **Blocked by** | FEUX cross-product rename policy |
| **Implementation phase** | WBI-P8 |
| **Notes** | New user-visible strings require all 9 locales before merge claim |

---

## Supplementary parameters (P1 target §7 — classified for P2)

| Parameter | P2 class | Default / source | Phase |
|-----------|----------|------------------|-------|
| DLQ replay roles | **BINDING** | `communication.admin` + break-glass audit | WBI-P5 |
| Meta test WABA | **TECHNICALLY_TUNABLE** | Required before production admission | WBI-P6 / META register |
| Entitlement guard feature flags | **TECHNICALLY_TUNABLE** | Names TBD in P4 PR; fail-closed default | WBI-P4 |
| Multi-number cap per org | **TECHNICALLY_TUNABLE** | Ops limit unless **WBI-OD-CAND-004** binds tier | WBI-P3 |

---

## Reconciliation summary

| ID | P1 register | P2 class |
|----|-------------|----------|
| WBI-PARAM-001 | Graph version | TECHNICALLY_TUNABLE |
| WBI-PARAM-002 | Retention 90d | TECHNICALLY_TUNABLE |
| WBI-PARAM-003 | Reconcile 5m | TECHNICALLY_TUNABLE |
| WBI-PARAM-004 | Retries 8 | TECHNICALLY_TUNABLE |
| WBI-PARAM-005 | Timeout 120s | TECHNICALLY_TUNABLE |
| WBI-PARAM-006 | DLQ batch 50 | TECHNICALLY_TUNABLE |
| WBI-PARAM-007 | Projection flag | DEFERRED / DISCOVERABLE (CC env) |
| WBI-PARAM-008 | No global fallback | BINDING |
| WBI-PARAM-009 | Automation OFF | BINDING |
| WBI-PARAM-010 | i18n prefix | BINDING |

---

## Change control

- **TECHNICALLY_TUNABLE** changes: note in phase PR + optional row append here in same workstream.
- **BINDING** changes: Owner decision or module authority amendment — not silent edits.
- **OWNER_COMMERCIAL**: only via approved candidate → binding record path.