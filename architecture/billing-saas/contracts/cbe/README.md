# CBE shared contracts (design authority)

**Status:** design-only — **no** generated runtime types in this PR.

| Rule | Detail |
|------|--------|
| **SSOT for DTO shapes** | `architecture/billing-saas/audits/commercial-billing-e2e/CBE_P3_SHARED_CONTRACT_SCHEMAS.md` + `cbe-provider-sync-schemas.v1.json` |
| **Implementation** | **Single owning workstream per schema** (see `CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md`) |
| **Consumers** | Import generated/bundled types from owner package only — **no duplicate DTO structs** |
| **Changes** | Version bump + backward-compat note + contract acceptance tests |

STI owns provider-facing schemas; SUB owns commercial-command schemas; coordinated schemas require both reviewers on PR.