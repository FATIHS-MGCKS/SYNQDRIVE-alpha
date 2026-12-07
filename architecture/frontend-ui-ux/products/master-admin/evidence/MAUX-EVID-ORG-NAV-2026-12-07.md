# MAUX-EVID-ORG-NAV-2026-12-07 — Organizations list ↔ detail navigation

**Date:** 2026-12-07  
**Type:** Navigation-only bugfix (MASTER_ORG_LIST_DRILLDOWN_STATE_URL_DESYNC / BACK sync)  
**Contract:** [`NAVIGATION_URL_CONTRACT.md`](../../../governance/NAVIGATION_URL_CONTRACT.md)

## Code

| Area | Change |
|------|--------|
| `frontend/src/master/App.tsx` | List `onSelectOrg` + detail `onBack` via `navigateMaster`; cross-hub `onOpenOrganization` / `onNavigateToOrg` aligned to `navigateMaster` (was missing `setCurrentView`) |
| `frontend/src/master/navigation/master-nav-url.ts` | Do not preserve `orgTab` when `orgId` absent (list view) |
| `frontend/e2e/master-organizations-navigation.spec.ts` | Mandatory regression matrix (`GATE_PLAYWRIGHT_ORGANIZATIONS_NAV` in P2B.5 gate-suite manifest + `master-dashboard-certification.yml`) |
| `frontend/e2e/playwright.config.ts` | `webkit-iphone-13` project |

## Verification (agent run)

- `vitest` `master-nav-url.test.ts`
- `npx playwright test -c e2e/playwright.config.ts master-organizations-navigation.spec.ts` (all projects: `mobile-375`, `tablet-768`, `desktop-1280`, `webkit-iphone-13`, `desktop-1440`, `desktop-1920`)

IAM/MFA/backend: unchanged.