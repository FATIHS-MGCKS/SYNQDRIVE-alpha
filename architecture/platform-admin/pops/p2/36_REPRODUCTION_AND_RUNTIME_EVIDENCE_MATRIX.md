# POPS-P2 — Reproduction and runtime evidence matrix (M05)

**Scope:** Maps **21** P0B audit domains and **30** inherited reproduction scenarios to **explicit** implementation subphases. Planning coverage only — runtime PASS requires POPS-P13.

## Audit domains (21/21)

| Domain ID | Planned subphase(s) | Evidence obligation |
|-----------|---------------------|---------------------|
| P0B-FE-i18n | POPS-P7.7 | Locale + formatting certification |
| P0B-FE-nav | POPS-P7.1,POPS-P7.2 | IA routing + drawer |
| P0B-FE-mobile | POPS-P7.7 | Responsive matrix |
| P0B-FE-runbook | POPS-P8.1 | Registry runbook delivery |
| P0B-FE-time | POPS-P4.4,POPS-P7.2 | Temporal provenance UI |
| P0B-FE-refresh | POPS-P10.4 | Poll/refresh budgets |
| P0B-FE-ux | POPS-P7.2,POPS-P7.3 | Signals vs incidents UX |
| P0B-BE-persistence | POPS-P4.1,POPS-P4.2 | Prisma incident model |
| P0B-BE-time | POPS-P4.4 | Timestamp fields |
| P0B-BE-diagnostics | POPS-P6.3,POPS-P6.4,POPS-P6.5 | Provider orchestrator |
| P0B-BE-health | POPS-P5.4,POPS-P5.6 | Health Authority |
| P0B-BE-semantics | POPS-P6.1 | Signal/incident separation |
| P0B-BE-telemetry | POPS-P6.5 | DIMO vehicle attribution |
| P0B-BE-processing | POPS-P6.5 | Queue linkage |
| P0B-XWS-dashboard | POPS-P11.1,POPS-P11.2 | MAD adapter + dual-read |
| P0B-XWS-billing | POPS-P5.1,POPS-P11.3 | Ingestion + bilateral |
| P0B-XWS-integ | POPS-P7.5 | Integrations tab |
| P0B-OBS | POPS-P9.1,POPS-P9.2 | Metrics + Grafana |
| P0B-SEC | POPS-P3.3,POPS-P6.1 | IAM guards |
| P0B-PROD | POPS-P13.1,POPS-RELEASE.1 | Production repro attestation |
| P0B-TEST | POPS-P13.1 | Master regression suite |

## Reproduction scenarios (30/30)

| # | Scenario | Domain | Planned subphase | Verification |
|---|----------|--------|------------------|----------------|
| 1 | Initial nav POPS | P0B-FE-nav | POPS-P7.1 | Route default overview + five-tab IA |
| 2 | Open drawer (overview) | P0B-FE-nav | POPS-P7.2 | Drawer open from overview cards |
| 3 | Close drawer | P0B-FE-nav | POPS-P7.2 | replaceState + a11y focus trap |
| 4 | Problems disappear | P0B-FE-nav | POPS-P7.2 | F03 regression harness scenario 4 |
| 5 | Multiple incidents | P0B-FE-nav | POPS-P7.2 | List virtualization + selection |
| 6 | Dashboard → POPS | P0B-XWS-dashboard | POPS-P11.1 | Deep link parity test |
| 7 | Runbook click | P0B-FE-runbook | POPS-P8.1 | Registry delivery not relative URL |
| 8 | Grafana Ops | P0B-OBS | POPS-P9.2 | Deeplink gateway |
| 9 | Core service details | P0B-FE-nav | POPS-P7.4 | Chip navigation |
| 10 | Processing details | P0B-BE-processing | POPS-P6.5 | Queue incident drawer link |
| 11 | Browser back | P0B-FE-nav | POPS-P7.1 | popstate handler |
| 12 | Forward | P0B-FE-nav | POPS-P7.1 | History stack test |
| 13 | Direct URL | P0B-FE-nav | POPS-P7.1 | url.test parity |
| 14 | Deep-link F5 | P0B-FE-nav | POPS-P7.2 | incidentId persistence |
| 15 | Full reload | P0B-FE-nav | POPS-P7.2 | SSR-less reload state |
| 16 | Auto poll 60s | P0B-FE-refresh | POPS-P10.4 | Single poll owner; F20 fix |
| 17 | Manual refresh | P0B-FE-refresh | POPS-P7.2 | Explicit refresh control |
| 18 | Duplicate refresh | P0B-FE-refresh | POPS-P10.4 | Remove duplicate buttons |
| 19 | Scroll preservation | P0B-FE-nav | POPS-P7.2 | List scroll position |
| 20 | incidentId in URL | P0B-FE-nav | POPS-P7.2 | Query param contract |
| 21 | Sticky overlap mobile | P0B-FE-mobile | POPS-P7.7 | F24 device matrix |
| 22 | Mobile table overflow | P0B-FE-mobile | POPS-P7.2 | DataTable responsive |
| 23 | Drawer responsive | P0B-FE-mobile | POPS-P7.2 | Breakpoints |
| 24 | Nav parity tabs | P0B-FE-nav | POPS-P7.1 | Five tabs present F05 |
| 25 | Loading/error | P0B-FE-ux | POPS-P7.2 | ErrorState + retry |
| 26 | Empty diagnostics | P0B-BE-diagnostics | POPS-P6.3 | F12 empty fixture |
| 27 | Stale hint | P0B-BE-health | POPS-P6.2 | Staleness chip |
| 28 | Permission restricted | P0B-SEC | POPS-P6.1 | 403 guard test OD-14 |
| 29 | Language switch | P0B-FE-i18n | POPS-P7.7 | Nine locales F01 |
| 30 | Dashboard round-trip | P0B-XWS-dashboard | POPS-P11.1 | Round-trip E2E |

## Runtime limitations (preserved)

- P0B recorded **0** EXECUTED_PASS runtime UI repros; blocked mobile (scenario 21) remains **device-dependent** until POPS-P7.7.
- Production UI repro is **POPS-P13.1** + optional **POPS-RELEASE.1** post-deploy checks per `44_`.
- Grafana live probes may be **read-only** only; no production mutation in planning ops.
