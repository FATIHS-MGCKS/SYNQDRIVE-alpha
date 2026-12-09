# HM autonomous execution matrix (prospective — INACTIVE)

**Status:** `INACTIVE` until Owner admission approval and verified merge of [`HM_PLAN_ADMISSION_RECORD.md`](HM_PLAN_ADMISSION_RECORD.md)  
**Admitted plan pin (proposed):** `f64c6ad6fec994689f202c7781cef9c6d46475d9`  
**Plan content SHA-256:** `483550f08b1abb253561c7b40d8c38ce9dad0262cbc930748b5c7e9087c185b7`

All autonomous merges require: predecessor phase exit gates, disjoint write scopes, independent technical + architecture reviews (security/FE when applicable), exact-HEAD mandatory CI, validators, `ARCHITECTURE_GOVERNANCE`, branch protection. **No** scope expansion or plan amendments without new Owner decision.

| Phase | Prospective authorization (after admission) | Boundary |
|-------|-------------------------------------------|----------|
| **HM-P1** | AUTONOMOUS EXECUTION AND MERGE | Docs/contracts; no runtime |
| **HM-P2** | AUTONOMOUS EXECUTION AND MERGE | HM transport/security; no canonical activation |
| **HM-P3** | AUTONOMOUS EXECUTION AND MERGE | VO exclusivity; no prod cutover |
| **HM-P4** | AUTONOMOUS EXECUTION AND MERGE | Telemetry PG/CH; no backfill |
| **HM-P5** | AUTONOMOUS EXECUTION AND MERGE | Connectivity boundary; deferred intel |
| **HM-P6** | AUTONOMOUS EXECUTION AND MERGE | Master Admin Vehicles UI |
| **HM-P7** | AUTONOMOUS EXECUTION AND MERGE | Repository certification; stops before ops |
| **HM-P8-A** | DOCS_ONLY_RELEASE_PREPARATION | No server access |
| **HM-P8-B** | DENIED — separate Owner authorization | Read-only production audit |
| **HM-P8-C** | DENIED — separate Owner authorization | Controlled release |
| **HM-P8-D** | DENIED — separate Owner authorization | Credentialed simulator E2E |

**Denied without Owner action:** plan body changes, governance weakening, admission self-merge, P8 operations, production access, provider mutations, paid activation.