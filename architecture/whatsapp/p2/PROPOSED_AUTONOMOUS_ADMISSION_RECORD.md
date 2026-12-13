# WBI P2 — Proposed autonomous admission record

| Field | Value |
|-------|-------|
| **Status** | **`PROPOSED`** — **NOT ACTIVE** |
| **Autonomous execution** | **`AUTONOMOUS_EXECUTION_ACTIVE=NO`** |
| **Merge authority** | **NOT GRANTED** |
| **Canonical phases** | **WBI-P3 … WBI-P13** (11) + **WBI-RELEASE** (separate operation) |
| **Owner decisions** | OD-WBI-001…007 + WBI-OD-COMM-001…005 + WBI-PARAM-002/008 — **14/14 APPROVED** |

> Merging the P2 documentation PR **does not** activate this record.

## 1. Preconditions (future Owner Plan Admission)

| # | Gate class | Requirement |
|---|------------|-------------|
| 1 | **Plan** | P2 normative bundle **MERGED** on `main`; digest pinned |
| 2 | **Architecture** | OD-WBI-001…007 + commercial/parameter register unchanged |
| 3 | **CC producer** | **CC-01 VERIFIED** required before **default-on** CC projection — **not** required to merge plan docs |
| 4 | **Billing** | **BILL-02** enforcement design satisfied on **WBI-P4**; **BILL-03** before **WBI-P12** emission |
| 5 | **VAI** | **VAI-02** ≥ PROPOSED; **RELEASE** calling blocked until VERIFIED |
| 6 | **Owner** | Explicit `WBI_P2_OWNER_PLAN_ADMISSION` operation |

## 2. §2.1 admission fields (template)

| Field | Proposed value |
|-------|----------------|
| Repository | `FATIHS-MGCKS/SYNQDRIVE-alpha` |
| Canonical plan paths | See [`evidence/NORMATIVE_PLAN_INTEGRITY_MANIFEST.sha256`](../evidence/NORMATIVE_PLAN_INTEGRITY_MANIFEST.sha256) |
| Admitted immutable plan SHA | `TBD` — Owner pins at admission |
| Objective | Implement **WBI-P3 … WBI-P13** per registers |
| Non-goals | LLM in WBI; BSP default; deploy without DSRG; `AUTHORITY_ACTIVE` without Production audit |

## 3. Proposed autonomous merge matrix (inactive) — eleven phases

| Phase | Objective (summary) | Proposed merge auth | **Current** |
|-------|---------------------|---------------------|-------------|
| **WBI-P3** | Multi-tenant persistence | `AUTONOMOUS_IMPLEMENTATION_AND_MERGE_AFTER_ALL_GATES` | **DENIED** |
| **WBI-P4** | Security, IAM, gateway, entitlement | Same | **DENIED** |
| **WBI-P5** | Durable async messaging | Same | **DENIED** |
| **WBI-P6** | Meta lifecycle / Embedded Signup | Same; live Meta manual | **DENIED** |
| **WBI-P7** | CC integration (flag-off until CC-01) | Same | **DENIED** |
| **WBI-P8** | Master / Org admin UX | Same | **DENIED** |
| **WBI-P9** | Templates, media, flows | Same | **DENIED** |
| **WBI-P10** | Deterministic automation | Same | **DENIED** |
| **WBI-P11** | WhatsApp Calling / VAI | Same; VAI-02 gated | **DENIED** |
| **WBI-P12** | Billing metering / Pricebook consumption | Same + BILL-03 | **DENIED** |
| **WBI-P13** | Integration + terminal certification | Same | **DENIED** |
| **WBI-RELEASE** | Controlled production | `SEPARATE_OWNER_GATE` | **DENIED** |

## 4. Phase-local foreign gates (do not block unrelated phases)

| Gate | Blocks | Independent work permitted |
|------|--------|----------------------------|
| **CC-01** | WBI-P7 **default-on** projection | WBI-P3–P6, P8–P10 flag-off CC adapter work |
| **BILL-03** | WBI-P12 customer emission | WBI-P4 entitlement guards |
| **VAI-02** | WBI-P11 RELEASE calling | All messaging phases |
| **WF-01** | WBI-P10 workflow triggers | Manual messaging |
| **Commercial open values** | RELEASE billing ON | P3–P11 infrastructure |

## 5–8

Unchanged intent: post-activation state machine, explicit denials, normative bundle index, future `WBI_P2_OWNER_ADMISSION_EVIDENCE.md` — all remain **PROPOSED / DENIED** until Owner activates admission on `main`.