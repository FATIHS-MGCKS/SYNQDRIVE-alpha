# SUB-P2 — Billing UX implementation plan

**Findings:** F-007–F-010, F-021–F-025, F-026.

## Surfaces

| Surface | PRs | Scope |
|---------|-----|-------|
| Master subscription overview | PR-041, PR-042 | Contract drawer; multi-tab refresh (SC-12) |
| Organization billing tab | PR-045 | Tenant-facing status, PM hint, invoices link |
| Invoices / PM read UI | PR-043, PR-044 | STI mirror APIs only; hybrid PM per OD-004 |
| i18n | PR-046 | Nine locales; keys per `.cursor/rules/i18n.mdc` |

## Read-state strategy

- React Query (or existing data hooks) invalidate on `subscription-changed` SSE/poll optional in later slice — plan documents full refresh on navigation + explicit invalidation after Master mutations.
- Degraded mode when STI unavailable (SC-17): cached mirror + banner.

## E2E

PR-050: Playwright paths for Master assign + org billing tab smoke (T3).