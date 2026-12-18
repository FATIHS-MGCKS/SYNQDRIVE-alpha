# VSN P2 — 48-subphase coverage matrix (post-reconciliation)

**Plan:** [`../../plans/VSN_P2_MASTER_IMPLEMENTATION_PLAN.md`](../../plans/VSN_P2_MASTER_IMPLEMENTATION_PLAN.md) · **Autonomy:** [`VSN_P2_AUTONOMY_RECONCILIATION.md`](VSN_P2_AUTONOMY_RECONCILIATION.md)

| Sub | Package | Covered | Owner per sub? | Phase merge gate | Notes |
|-----|---------|---------|----------------|------------------|-------|
| PH0.1 | — | YES | Plan + independent P2 review | — | G4 via unified charter |
| PH0.2 | — | YES | Unified admission only | — | Replaces per-phase G5 charter |
| PH0.3 | — | YES | No | — | Coordinator manifest @ main HEAD |
| PH1.1 | 1 | YES | No | PH1 PR | HM contracts; no HM code |
| PH1.2 | 1 | YES | No | PH1 PR | Prod read-only baseline |
| PH1.3 | 1 | YES | No | PH1 PR | VSN-P1R-01 plan; VO coordinate |
| PH1.4 | 1 | YES | No | PH1 PR | Post-deploy SHA reconcile |
| PH2.1 | 2 | YES | No | PH2 PR | DIMO inventory |
| PH2.2 | 2 | YES | No | PH2 PR | FSD/VLS/CH evidence |
| PH2.3 | 2 | YES | No | PH2 PR | HM_REFERENCE_IMPORT_v1 |
| PH2.4 | 2 | YES | No | PH2 PR | R-06 fail-closed; IR if tooling |
| PH2.5 | 2 | YES | No | PH2 PR | Ruptela supplemental |
| PH2.6 | 2 | YES | No | PH2 PR | OEM/model/interval draft rows |
| PH3.1 | 3 | YES | No | PH3 PR | After **full** PH2 exit |
| PH3.2 | 3 | YES | No | PH3 PR | Mapping registry |
| PH3.3 | 3 | YES | No | PH3 PR | HM delivery rows |
| PH3.4 | 3 | YES | No | PH3 PR | R-08 read APIs |
| PH3.5 | 3 | YES | No | PH3 PR | R-04 revision rules |
| PH3.6 | 3 | YES | No | PH3 PR | Consumer registry seed |
| PH4.1 | 4 | YES | No | PH4 PR | Declared/observed axes |
| PH4.2 | 4 | YES | No | PH4 PR | Historical availability |
| PH4.3 | 4 | YES | No | PH4 PR | FSD vs native |
| PH4.4 | 4 | YES | No | PH4 PR | Source timestamps |
| PH4.5 | 4 | YES | No | PH4 PR | DIMO cadence only |
| PH4.6 | 4 | YES | No | PH4 PR | Evidence semantics |
| PH5.1 | 5 | YES | No | PH5 PRs | Consumer registry |
| PH5.2 | 5 | YES | No | PH5 PRs | Native read audit |
| PH5.3 | 5 | YES | No | PH5 PRs | Module M1 |
| PH5.4 | 5 | YES | No | PH5 PRs | M2–M3 migration |
| PH5.5 | 5 | YES | No | PH5 PRs | M4; R-01 at cutover |
| PH6.1 | 6 | YES | No | PH6 PR | FEUX read-first entry |
| PH6.2 | 6 | YES | No | PH6 PR | VSN read-only table |
| PH6.3 | 6 | YES | No | PH6 PR | Mapping drawer |
| PH6.4 | 6 | YES | No | PH6 PR | Vehicle drill-through |
| PH6.5 | 6 | YES | No | PH6 PR | licensePlate OD-02 |
| PH6.6 | 6 | YES | No | PH6 PR | VSI tab; **entry PH4.6** |
| PH6.7 | 6 | YES | No | PH6 PR | Locale date/time |
| PH7.1 | 7 | YES | No | PH7 PR | RBAC regression |
| PH7.2 | 7 | YES | No | PH7 PR | Import fail-closed tests |
| PH7.3 | 7 | YES | No | PH7 PR | PG integration |
| PH7.4 | 7 | YES | No | PH7 PR | CH integration |
| PH7.5 | 7 | YES | No | PH7 PR | UI integration |
| PH8.1 | 8 | YES | No | PH8 PR | R-01/04/06/08 rollup |
| PH8.2 | 8 | YES | No | PH8 PR | P0 G2 obligations |
| PH8.3 | 8 | YES | Reviewer | PH8 PR | Independent program review |
| PH8.4 | 8 | YES | G1b ref | PH8 PR | FEUX rollup |
| PH8.5 | 8 | YES | **Deploy Owner** | — | No autonomous merge/deploy |
| PH8.6 | 8 | YES | **G6 Owner** | — | Post-deploy cert |

**Count:** 48 / 48 subphases **IN_SCOPE**.

**Owner milestones outside subphases:** unified admission (PH0), **G3** catalog scope, **OD-03** batches, **PH8.5** deploy.