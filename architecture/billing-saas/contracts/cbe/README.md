# CBE shared contracts (design authority)

**Status:** SUB-P2-PR-001 sealed v1 JSON Schemas + backend barrel (`backend/src/modules/billing/contracts/cbe`). **SF1 (`CBE-GATE-SF1`)** certification evidence: [`../plans/subscription-management/evidence/SF1_CAT_ATTESTATION.md`](../plans/subscription-management/evidence/SF1_CAT_ATTESTATION.md) (SUB-P2-PR-005, CAT-01/02).

| Rule | Detail |
|------|--------|
| **SSOT for DTO shapes** | `architecture/billing-saas/audits/commercial-billing-e2e/CBE_P3_SHARED_CONTRACT_SCHEMAS.md` + sealed `cbe.*.v1.json` files below |
| **Sealed SUB contracts** | `cbe.lifecycle-command.v1.json`, `cbe.lifecycle-command-result.v1.json`, `cbe.outbox.subscription-changed.v1.json`, `cbe.discount-projection.v1.json` (+ `cbe.common.definitions.v1.json`) |
| **Legacy bundle** | `cbe-provider-sync-schemas.v1.json` — design catalog; prefer sealed files for CI/AJV |
| **Implementation** | **Single owning workstream per schema** (see `CBE_P3_EXCLUSIVE_IMPLEMENTATION_OWNERSHIP.md`) |
| **Consumers** | Import types/validators from `backend/src/modules/billing/contracts/cbe` — **no duplicate DTO structs** |
| **Changes** | Version bump + backward-compat note + contract acceptance tests |
| **Fixtures** | `fixtures/*.sample.json` — positive samples; `aggregateId` must remain billing UUID, never `sub_*` |

STI owns provider-facing schemas; SUB owns commercial-command schemas; coordinated schemas require both reviewers on PR.