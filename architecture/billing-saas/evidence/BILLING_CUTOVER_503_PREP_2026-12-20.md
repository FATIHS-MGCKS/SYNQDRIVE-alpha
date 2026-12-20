# Billing pricebook controlled cutover — CUTOVER-503 implementation prep

| Field | Value |
|-------|-------|
| Date | 2026-12-20 |
| Base candidate (prior review) | `13ce838a194340142de03bf189115cf9d451e1d1` |
| Production mutations | **None** (repository + Project store docs only) |
| Case | `CUTOVER-503` (MANDATORY_ACCEPTANCE_MATRIX release gate) |

## Repository changes

- HTTP barrier: `BILLING_PRICEBOOK_MUTATIONS_DRAINING=true` → HTTP **503** `PRICEBOOK_MUTATIONS_DRAINING` + `Retry-After` on decorated admin pricebook mutation routes (`BillingController`).
- **External barrier (Phase 1, old binaries):** `backend/scripts/ops/billing-pricebook-cutover-external-barrier*.sh` + nginx snippet; see `architecture/dsrg/evidence/BILLING_PRICEBOOK_EXTERNAL_BARRIER_2026-12-20.md`.
- **Terminal closure (2026-12-20):** rolling interlock, full cutover executor phases, CI — `BILLING_CUTOVER_TERMINAL_CLOSURE_2026-12-20.md`, `BILLING_PRICEBOOK_CONTROLLED_CUTOVER_RUNBOOK.md`.
- Contract tests: `backend/src/modules/billing/pricebook-cutover-503.contract.spec.ts`, `billing-pricebook-cutover-executor.contract.selftest.sh`.
- Ops read-only preflight: `backend/scripts/ops/billing-pricebook-production-preflight-readonly.sh`.
- Operator runbook + recovery procedures: Project store `docs/billing-pricebook-controlled-cutover-runbook.md`, `docs/billing-cutover-recovery-procedures.md`; repository mirror `BILLING_PRICEBOOK_CONTROLLED_CUTOVER_RUNBOOK.md`.

## Explicit non-claims

- No production deploy, env write, or migrate on VPS.
- Rolling deploy script unchanged; first cutover still requires **non-rolling** process containment per `LOCK_NAMESPACE_AND_SERIALIZATION.md`.
- `RELEASE_READY` / `OD-RELEASE-AUTH` / `OD-P3-CUTOVER` production rehearsal rows remain **CHECKLIST_PENDING** until Owner-authorized execution.

## Validation

```bash
cd backend && npx jest src/modules/billing/pricebook-cutover-503.contract.spec.ts
```