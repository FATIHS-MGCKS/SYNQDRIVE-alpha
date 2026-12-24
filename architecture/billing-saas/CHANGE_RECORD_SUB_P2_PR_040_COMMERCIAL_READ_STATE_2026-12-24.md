# CHANGE_RECORD — SUB-P2-PR-040 Unified commercial read-state APIs

| Field | Value |
|-------|-------|
| Workstream | SUB-P2-PR-040 |
| Phase | PH-D-UX |
| Date | 2026-12-24 |
| Type | Unified read-only commercial snapshot API (entitlement + contract + dunning) |
| Findings | SUB-F-007 |
| Owner decisions | OD-CBE-P2-007 |
| Acceptance | JA-OBS-006, JA-SC-12, CAT-03 |
| Depends | CBE-GATE-SF1 (satisfied); base main @ `e8d2c44c6c1a9d295ad61d2bc3a50e647cbbc2d3` |

## Change

- `backend/src/modules/billing/dto/commercial-read-state.dto.ts` — unified `CommercialReadStateDto` for UX consumers.
- `backend/src/modules/billing/commercial-read-state.service.ts` — aggregates entitlement resolver, contract resolver, lifecycle lockVersion, OPD-01 dunning snapshot; fail-closed org binding.
- `backend/src/modules/billing/billing.service.ts` — `getCommercialReadState` facade.
- `backend/src/modules/billing/billing.module.ts` — registers `CommercialReadStateService` (coordinator scope note).
- `backend/src/modules/billing/master-subscription.controller.ts` — `GET admin/billing/organizations/:orgId/subscription/commercial-read-state` (coordinator scope note).

## Why

SUB-F-007 / JA-OBS-006: Master Admin surfaces currently reconcile contract, entitlement, and dunning through separate calls; a single read model enables SUB-P2-PR-041/042 UX consistency without Stripe execution.

## Validation

- `npm test -- --testPathPatterns='commercial-read-state'`
- `bash architecture/scripts/validate-module-registry.sh`
- `node architecture/scripts/moi/moi-ledger-validate.mjs --layer-a-only`

## Non-effects

- No Stripe API execution; no financial activation (`CAT-03` attestation on DTO).
- No production migration or deploy.
- No `PROGRESS_LEDGER.md` on this feature PR (MOI layer-a fragment only).

## Rollback

Revert service + route; UI continues per-tab fetches (`/subscription`, `/overview`).