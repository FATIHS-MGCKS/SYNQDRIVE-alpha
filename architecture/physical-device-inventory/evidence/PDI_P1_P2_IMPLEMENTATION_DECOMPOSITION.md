# PDI-P1 — P2 implementation decomposition (planning input only)

**Not admitted:** autonomous implementation plan · **Owner admission required** for PDI-P2 execution

## Phase map

| Phase | Objective | Findings | Deps | Write scope | Parallel? |
|-------|-----------|----------|------|-------------|-----------|
| **P2-BE-1** | Read models: vehicle/org projections, list enrichment | F05, F06, F10 | VO org read APIs | PDI backend + types | With P2-TEST-1 |
| **P2-TEST-1** | F-008 deterministic tests + evaluator coverage | F-008 | None | PDI backend tests | With P2-BE-1 |
| **P2-SEC-1** | Serialization auth + MFA mapping resolution | F07, F-013 | IAM gaps closed | PDI controllers + IAM coord PR | After gaps |
| **P2-UI-1** | Unified hub: KPI, filters, pagination, table | F01–F03, F09–F011 | P2-BE-1 partial | PDI frontend hub | After BE list fields |
| **P2-UI-2** | DetailDrawer + history i18n | F04, F-014 | FEUX | PDI frontend drawer | After P2-UI-1 |
| **P2-TEST-2** | Playwright desktop/mobile | F-015 | P2-UI-* | `e2e` or MA playwright | After UI |
| **P2-PROD-1** | Read-only production audit | F-016 | DSRG auth | evidence docs only | After implementation merged |

## Per-phase acceptance (summary)

- **P2-BE-1:** Integration tests prove plate omitted when policy denies; pagination stable sort.
- **P2-TEST-1:** Monitoring spec passes on any calendar day.
- **P2-SEC-1:** Operation matrix fully mapped or gaps accepted in decision register.
- **P2-UI-1:** Feature parity matrix automated checklist green.
- **P2-UI-2:** Drawer a11y; no raw audit enums.
- **P2-TEST-2:** CI Playwright job includes PDI spec.
- **P2-PROD-1:** PRODUCTION_BASELINE populated.

## Cross-workstream gates

- Prisma: no concurrent migration PRs.
- VO: confirm vehicle display DTO before plate work.
- VDC: architecture review if any connectivity field added to drawer.

## Production boundary

All phases: **writes remain default-off in production** until separate Owner operational authorization (OD-PDI-004).