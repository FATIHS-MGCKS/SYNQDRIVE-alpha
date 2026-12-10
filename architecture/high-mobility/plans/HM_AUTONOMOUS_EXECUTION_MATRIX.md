# HM autonomous execution matrix

| Field | Value |
|-------|-------|
| **Owner decision** | **HM-OD-PLAN-ADMIT: APPROVED** |
| **Admitted plan pin** | `f64c6ad6fec994689f202c7781cef9c6d46475d9` |
| **Plan content SHA-256** | `483550f08b1abb253561c7b40d8c38ce9dad0262cbc930748b5c7e9087c185b7` |
| **Effective on `main`** | **YES** — admission merge `1091533de` verified 2026-12-10 |
| **Matrix status** | **`ACTIVE_ON_MAIN`** (per-phase gates + `main` CI seal for admission merge) |

Per-phase autonomous execution is **Owner-authorized** on `main` (admission merge `1091533de`; HM-P1 sealed per [`../evidence/P1_PHASE_EXIT_2026-12-10.md`](../evidence/P1_PHASE_EXIT_2026-12-10.md)). Every PR still requires predecessor exit gates, disjoint write scopes, independent reviews, exact-HEAD CI, validators, and `ARCHITECTURE_GOVERNANCE`.

| Phase | Owner authorization | Effective |
|-------|---------------------|-----------|
| **HM-P1** | AUTONOMOUS_EXECUTION_AND_MERGE_AUTHORIZED | **SEALED** — closeout PR #2586 |
| **HM-P2** | AUTONOMOUS_EXECUTION_AND_MERGE_AUTHORIZED | **IN_PROGRESS** — P2-A slice PR; see [`../evidence/HM_P2_P2A_IMPLEMENTATION_2026-12-10.md`](../evidence/HM_P2_P2A_IMPLEMENTATION_2026-12-10.md) |
| **HM-P3** | AUTONOMOUS_EXECUTION_AND_MERGE_AUTHORIZED | After admission merge |
| **HM-P4** | AUTONOMOUS_EXECUTION_AND_MERGE_AUTHORIZED | After admission merge |
| **HM-P5** | AUTONOMOUS_EXECUTION_AND_MERGE_AUTHORIZED | After admission merge |
| **HM-P6** | AUTONOMOUS_EXECUTION_AND_MERGE_AUTHORIZED | After admission merge |
| **HM-P7** | AUTONOMOUS_EXECUTION_AND_MERGE_AUTHORIZED | After admission merge |
| **HM-P8-A** | DOCS_ONLY_RELEASE_PREPARATION_AUTHORIZED | After admission merge |
| **HM-P8-B** | DENIED — separate Owner authorization | — |
| **HM-P8-C** | DENIED — separate Owner authorization | — |
| **HM-P8-D** | DENIED — separate Owner authorization | — |

**Denied:** plan body changes without new Owner decision; governance weakening; agent merge of #2584; P8 ops without separate task; production; provider mutations; paid activation.