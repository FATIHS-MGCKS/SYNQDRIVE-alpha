# VAI P2 — Cross-workstream dependency matrix

| Dep ID | VAI phase | Owner workstream | Capability | State on main | Class | Block | Coordination |
|--------|-----------|------------------|------------|---------------|-------|-------|--------------|
| VAI-DEP-01 | D-05 admission | Billing/Pricebook | Stripe SKU + entitlement | **DEFERRAL-05 REQ** before paid impl | Hard | Paid commercial implementation | RO-VAI-04; Billing PR review; no LIVE Stripe in autonomous scope |
| VAI-DEP-02 | E-* | Communication Center | Projection + channel nav | Partial adapters | Soft | COM-07 polish | CC contract tests |
| VAI-DEP-03 | F-03 | Rental | Booking/customer write ports | Read port only | Hard | MCP writes | Rental port expansion PRs |
| VAI-DEP-04 | C,E | Platform i18n | 9-locale dictionaries | Debt F-P1-007 | Soft | UX complete | `i18n:check` |
| VAI-DEP-05 | B-05,J-03 | Twilio/EL | Live inventory | DEFERRAL-03 | Hard | Topology binding | RO-VAI-03 |
| VAI-DEP-06 | J-* | DSRG | Deploy + flags | DEFERRAL-01/04 | Hard | Production | Owner deploy |
| VAI-DEP-07 | — | EMI | Email channel patterns | N/A | Low | None | Doc reuse only |
| VAI-DEP-08 | — | WBI | WhatsApp patterns | N/A | Low | None | Doc reuse only |
| VAI-DEP-09 | H-01 | Master Dashboard | Shared KPI surfaces | Active P4 | Soft | Analytics labels | Dashboard contract |
| VAI-DEP-10 | All merges | MOI | Exact-head CI / merge policy | ACTIVE V1.1 | Hard | Autonomous merge | MOI-OD compliance |
| VAI-DEP-11 | A-01 | IAM | RBAC keys + MFA | Exists | Soft | Privileged actions | IAM key registry |
| VAI-DEP-12 | G-03 | Data governance | DSR/export/delete | Platform | Medium | Privacy automation | GDPR pipeline |

**CROSS_WORKSTREAM_BLOCKERS (at plan prep):** VAI-DEP-01,05,06 for production; VAI-DEP-03 for certified MCP writes.  
**CROSS_WORKSTREAM_SCOPE_VIOLATIONS:** None planned (no Billing authority duplication).

## Shared file ownership (collision prevention)

| Area | Owner | VAI may touch when admitted |
|------|-------|------------------------------|
| `backend/src/modules/billing/*` | Billing | Consume APIs only; D-05 with Billing reviewer |
| `frontend/src/rental/components/communication-center/*` | CC + Rental | E-* subphases |
| `architecture/platform-reorientation/PROGRESS_LEDGER.md` | Platform | Append VAI rows only |
| `.github/workflows/*` | Platform/MOI | A-05 adds voice workflow — Coordinator coordinates |