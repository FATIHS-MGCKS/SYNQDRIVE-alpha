# PDI-P0 — Test & coverage inventory

**Date:** 2026-12-10 · **Production:** not exercised

## Frontend (Vitest)

| Artifact | Status |
|----------|--------|
| `physical-device-inventory.hub.test.tsx` | **PASS** (1 test) — list load + tab shell |
| `pdi-provider-binding.test.ts` | **PASS** (15) |
| `pdi-master-intelligence-ui.test.ts` | **PASS** (2) |
| `physical-device-inventory.api-contract.test.ts` | **PASS** (1) |
| **Run:** `npm test -- --run src/master/physical-device-inventory/` | 19/19 pass |

**Gaps:** No test for monitoring tab content; no detail dialog/drawer interaction; no i18n assertions per PDI keys (keys live in dedicated locale files).

## Backend (Jest)

| Category | Files | Notes |
|----------|------|-------|
| Unit / firewall | `*.spec.ts` (identifier, lifecycle, security metadata) | Mostly pass |
| Postgres integration | `*.postgres.integration.spec.ts`, operator CLI specs | Skipped without PG in quick run |
| Identity monitoring | `pdi-identity-monitoring.service.spec.ts` | **REMEDIATED** on PDI-PR-003A-F008 (`PDI-T-008`) — injectable clock + boundary cases; was **FAIL** (PDI-P0-F-008) on `main` |
| Operator P1B7 | `pdi-p1b7-identity-verify-operator.spec.ts` | Worker crash in aggregate run |

**CI workflow:** [`.github/workflows/physical-device-inventory-postgres-ci.yml`](../../../.github/workflows/physical-device-inventory-postgres-ci.yml) — dedicated PG gate (not executed in P0 agent run).

## Authorization / cross-tenant

- Controller metadata tests exist ([`physical-device-inventory.controller.security.spec.ts`](../../../backend/src/modules/physical-device-inventory/physical-device-inventory.controller.spec.ts))
- **Gap:** No dedicated HTTP security integration spec grep match for full route matrix

## Architecture validators

| Command | P0 result |
|---------|-----------|
| `bash architecture/scripts/validate-module-registry.sh` | Run at PR seal |
| `cd frontend && npm run i18n:check` | **PASS** (structural; platform partial locales unrelated to PDI files) |

## Playwright / responsive

**UNVERIFIED** — no located E2E covering `view=device-inventory` (PDI-P0-F-015).