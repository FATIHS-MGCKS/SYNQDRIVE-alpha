# P8-PR1 — IA routes + nav

| Field | Value |
|-------|-------|
| Inventory | P8-PR1 |
| Predecessor | P7 phase exit on `main` @ `e43fce69c` (closeout #2792) |
| Owner decision | **OD-MD-P8-IA** — 3-hub IA; **Overview** default |
| Governance | **MCE V1.3** · MOI OPEN fragment-only on feature PR · no `PROGRESS_LEDGER` on feature |
| Primary acceptance | **P8-IA-01**, **P8-PERM-01** |
| Gate | Playwright smoke (`master-dashboard-p8-pr1-ia-smoke.spec.ts`) |

## Delivered (feature PR)

- **`frontend/src/master/dashboard-v2/`** — hub config (Overview / Business / Technical), `mdHub` URL param, permission-aware visible hubs, shell tabs (`MasterPageTabs`).
- **Overview hub** retains existing `MasterDashboardView` (operational dashboard) — Business/Technical use non-KPI `EmptyState` placeholders until P8-PR4/PR5.
- **P8-PERM-01:** Technical hub hidden for billing-only users; `mdHub=technical` normalizes to Overview.
- **i18n:** P8-PR1 hub + placeholder keys in all **9** product locales.
- **CI:** `GATE_FRONTEND_DASHBOARD` vitest `master-dashboard-v2-ia.p8-pr1*` + Playwright smoke.

## Explicit non-goals

- Executive KPI UI (P8-PR2), Action Center / Business / Technical section content (P8-PR3–PR5), historical charts (P8-PR6).
- Production deploy.

Independent review: [`P8_PR1_INDEPENDENT_REVIEW_2026-12-18.md`](P8_PR1_INDEPENDENT_REVIEW_2026-12-18.md) (pending cert HEAD).

## CI stabilization (post-feature)

- E2E hub tab `data-testid` uses `-tab-` (not `-tab-control-`) per `MasterPageTabs`.
- Billing Playwright fixtures: `/auth/me` override + `canAccessMasterApp()` on `/master` route (billing delegates).
- **Operational cache:** `assertIdentityBoundary()` no longer `commitSnapshot()` on every `getSnapshot` for unauthorized principals (fixes React infinite loop for billing-only dashboard).