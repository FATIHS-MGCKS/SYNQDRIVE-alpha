# Voice Assistant Platform — test coverage matrix (P0)

## NPM entrypoints (not GH workflow-bound)

| Script | Scope |
|--------|--------|
| `npm run test:voice:security` | 12 Jest patterns — **11 pass, 1 fail** (E-P0-03) |
| `npm run test:voice:staging-e2e` | Matrix spec + config |
| `npm run audit:voice-secrets` | Secret scan |
| `frontend npm run test:voice:e2e` | Playwright mocked control plane |

**CI:** No `.github/workflows` reference to voice scripts (F-P1-004).

## Backend spec inventory

**61** `*voice*` / `*twilio*` spec files (invoice paths excluded) — see P0 explore inventory.

Categories: tenant isolation, MCP security, webhook pipeline, Twilio characterization, billing, protection, communication voice projection postgres integration, booking read port.

## Frontend tests

**14+** vitest/characterization files under `voice-assistant/` and master `voice-control-plane-admin.test.ts`; CC navigation/RBAC tests.

## E2E matrix (`voice-staging-e2e.matrix.ts`)

28 scenarios — tiers: preflight, ci-mock, integration-mock, e2e-manual-live.

| Coverage area | Automated ci-mock | Live provider |
|---------------|-------------------|---------------|
| Webhook signatures | Yes | — |
| MCP read/write | Yes | — |
| Cross-tenant negative | **Failing** | — |
| Live inbound/outbound PSTN | Skipped | Manual + env gates |
| Canary staging org | Config spec only | Runbook |

## Proposed P1/P2 certification matrix (summary)

| Must-have before production | Current |
|-----------------------------|---------|
| All `test:voice:security` green | **NO** |
| Entitlement guard contract tests | **MISSING** |
| Live canary on staging org | **NOT EVIDENCED** |
| Production read-only acceptance doc | **MISSING** |
| CI gate includes voice security bundle | **NO** |
| Playwright + matrix row 28 | Mocked only |