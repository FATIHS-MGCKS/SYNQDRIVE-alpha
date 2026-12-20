# Billing pricebook controlled cutover — CUTOVER-503 implementation prep

| Field | Value |
|-------|-------|
| Date | 2026-12-20 |
| Base candidate (prior review) | `13ce838a194340142de03bf189115cf9d451e1d1` |
| Production mutations | **None** (repository + Project store docs only) |
| Case | `CUTOVER-503` (MANDATORY_ACCEPTANCE_MATRIX release gate) |

## Repository changes

- HTTP barrier: `BILLING_PRICEBOOK_MUTATIONS_DRAINING=true` → HTTP **503** `PRICEBOOK_MUTATIONS_DRAINING` + `Retry-After` on decorated admin pricebook mutation routes (`BillingController`).
- Contract tests: `backend/src/modules/billing/pricebook-cutover-503.contract.spec.ts`.
- Ops read-only preflight: `backend/scripts/ops/billing-pricebook-production-preflight-readonly.sh`.
- Operator runbook + recovery procedures: Project store `docs/billing-pricebook-controlled-cutover-runbook.md`, `docs/billing-cutover-recovery-procedures.md`.

## Explicit non-claims

- No production deploy, env write, or migrate on VPS.
- Rolling deploy script unchanged; first cutover still requires **non-rolling** process containment per `LOCK_NAMESPACE_AND_SERIALIZATION.md`.
- `RELEASE_READY` / `OD-RELEASE-AUTH` / `OD-P3-CUTOVER` production rehearsal rows remain **CHECKLIST_PENDING** until Owner-authorized execution.

## Validation

```bash
cd backend && npx jest src/modules/billing/pricebook-cutover-503.contract.spec.ts
```