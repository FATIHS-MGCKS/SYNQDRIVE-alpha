# WBI — Authority gate taxonomy (planning vs implementation)

| Field | Value |
|-------|-------|
| **Operation** | INC-WBI-002 reconciliation |
| **Purpose** | Single vocabulary for CC, Billing, and foreign producer gates |

| Gate class | Meaning | Example |
|------------|---------|---------|
| **Documentation planning** | P2 master plan merge | P2 PR #2649 |
| **Owner Plan Admission** | Pins plan SHA; may authorize phase **implementation** | Future `WBI_P2_OWNER_PLAN_ADMISSION` |
| **Phase-local implementation** | Code merge for phase N with flags | WBI-P7 projection **off** while CC-01 pending |
| **Producer contract VERIFIED** | Foreign authority evidence on `main` | CC-01 before default projection |
| **Production readiness** | RELEASE / DSRG / Meta M-* gates | WBI-RELEASE |

**CC-01 (binding):** Mandatory before **canonical Communication Center projection default activation**. Does **not** block P2 plan documentation merge. Does **not** block flag-off WBI-P7 integration development when write scopes coordinated.

**P1 §8 items 2–4:** Remain **implementation / RELEASE** prerequisites — reconciled here without weakening global CC-01 for production projection.