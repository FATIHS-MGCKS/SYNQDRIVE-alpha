# VSN P1 — dependency and certification gates

Inherits P0 [`P0_DEPENDENCY_GATES.md`](../p0-reconciliation/P0_DEPENDENCY_GATES.md). **P1 seal does not close runtime blockers.**

**Seal:** [`VSN_P1_FINAL_OWNER_DECISION_SEAL.md`](VSN_P1_FINAL_OWNER_DECISION_SEAL.md).

## G1 — P1 architecture and Owner decisions

| Item | Post-seal status |
|------|------------------|
| Target architecture document | **FINAL CANDIDATE** — [`VSN_P1_TARGET_ARCHITECTURE.md`](../../plans/VSN_P1_TARGET_ARCHITECTURE.md) |
| Two-tab IA under Master Intelligence anchor | **SEALED** — VSN-OD-01 C+ |
| All VSN-OD-01 … 10 | **SEALED** |
| HM reference policy | **SEALED** — `HM_REFERENCE_IMPORT_VSN_v1`, no prod SDK |

**G1 verdict:** **OWNER_DECISIONS_SEALED** — `AWAIT_INDEPENDENT_P1_REVIEW`.

## Certification dependency resolution (circular break)

Previously implicit cycles are **resolved** as follows:

```text
G5 (implementation) ──depends on──> Owner implementation admission + scoped G2a/G3a slices
G3  (catalog freeze) ──depends on──> Owner scope + import QA + mapping coverage  (NOT G2 OBSERVED)
G2  (full P1 cert)   ──depends on──> Production runtime evidence               (NOT G3 freeze)
G2a (module pilot)   ──depends on──> Per-module trace + tests                   (NOT full G2)
G3a (mapping scope)  ──depends on──> Owner subset + HM_REFERENCE_IMPORT extract (NOT empirical HM profiling)
G4  (P2 admission)   ──depends on──> Independent P1 review + Owner scope         (NOT merge of P1 PR)
G6  (production)     ──depends on──> Deploy + DSRG                               (NOT P1 doc merge)
```

| Former cycle | Resolution |
|--------------|------------|
| G3 needs G2 OBSERVED before declared intervals | **Denied** — declared intervals from **public doc import** only; OBSERVED is separate axis |
| G2 needs G3 freeze before consumer migration | **Denied** — **G2a** module gates + Owner slices; catalog can stay unfrozen |
| Implementation needs full certification | **Denied** — **G5** admits phased M0–M4 with flags; full G2 only for production **claims** |

## G2 — P1 final certification (unchanged blockers)

| Item | Notes |
|------|-------|
| Native OBSERVED production proof | Still **BLOCKER** for full certification claims |
| Consumer bypass remediation | **PARTIAL** — migration phases + **existing** consumer migration |
| CH production counts | **BLOCKER** |
| HM production parity | **BLOCKER** |
| UI runtime verification | **BLOCKER** until impl + Clerk test env |

**G2 verdict:** **NOT_READY**

## G3 — Catalog scope freeze (unchanged request status)

Requires **VSN-OD-08** Owner subset + **`HM_REFERENCE_IMPORT_VSN_v1` execution** (import authorized at policy level; **job not authorized** until G5).

**Does not require:** G2 closure, empirical HM profiling, Airtable, production SDK.

**G3 verdict:** **NOT_READY** — **no freeze requested** at seal.

## G4 — P2 master plan admission

Requires: **Independent P1 review** complete, Owner scope, progress on G2/G3 per slice, **VSN-OD-10** doc baseline.

**G4 verdict:** **NOT_READY**

## G5 — Implementation start

**DENIED** — `IMPLEMENTATION_AUTHORIZED=NO`.

## G6 — Production certification

**NOT_STARTED** — HM deploy + DSRG attestation.

## P1-specific gate extensions

| Gate | Criterion | Owner? |
|------|-----------|--------|
| **G1c** | Independent architecture review (e.g. Grok 4.7) vs remote HEAD | Yes (reviewer) |
| **G1b** | FEUX sign-off on two-tab redesign | Yes |
| **G2a** | Consumer registry matches runtime tracing for **pilot module** | Engineering |
| **G3a** | Mapping registry covers Owner-selected catalog scope | Yes |
| **G3b** | HM import extraction QA + provenance audit | Engineering + Owner acceptance of UNKNOWN policy |

## HM workstream coupling (read-only)

| HM milestone | VSN dependency |
|--------------|----------------|
| HM-P4 on production | HM empirical paths testable |
| HM-P5 connectivity | VSI current availability for HM |
| HM-P8 | Production HM baseline reconciliation |
| HM-P6 | Separate HM Master surfaces — Intelligence shell hosts **VSN+VSI only** |