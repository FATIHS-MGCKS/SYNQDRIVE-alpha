# Cross-workstream isolation snapshot (admission prep)

**Refresh before every HM implementation phase.** Do not modify competing workstreams from HM admission PR.

| Workstream | Risk to HM | HM mitigation |
|------------|-----------|---------------|
| **Billing P3–P7** | Shared Prisma/billing APIs; HM-P7 depends on certified Billing on `main` | Serialize schema/API edits; hand policy defects to Billing authority; refresh `main` before P7 |
| **Master Dashboard P2.x** | Shared frontend/master routes | Disjoint UI write scopes; no dashboard regression edits from HM |
| **Vehicle Onboarding V2B** | Case/activation/outbox single rail | HM-P3 touches only coordinated VO contracts; no `BILLING_SINGLE_RAIL` arm |
| **Users & IAM** | MFA/permission surfaces | Read-only unless IAM-owned PR required for HM UI |
| **VDC / telemetry / ClickHouse** | Shared signal and CH writers | Coordinate P4/P5 minimal deltas with owning authorities |
| **Master Admin FEUX** | Vehicles navigation shell | P6 under FEUX contract; nine-locale i18n |
| **Shared `schema.prisma`** | Migration ordering conflicts | Explicit migration ownership per phase; no admission-time migrations |

**Open PR scan:** refresh via `gh pr list` on execution start; record conflicts in phase task contracts (plan §2.1, GOV-02).