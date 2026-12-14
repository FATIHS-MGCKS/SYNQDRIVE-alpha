# POPS-P0B — Deep audit coverage matrix (prepared, not executed)

| Domain ID | Objective | Authority | Owner findings | P0B completion criteria |
|-----------|-----------|-----------|----------------|-------------------------|
| P0B-FE-i18n | 9-locale ops hub | i18n + FEUX | F01, F26, AF01 | i18n:check clean for new keys; locale screenshots |
| P0B-FE-nav | IA, tabs, drawer routing | FEUX master | F02,F03,F05,F10 | 30-scenario nav sheet REPRODUCED |
| P0B-FE-mobile | Overflow, header | FEUX | F19,F24 | Device recordings |
| P0B-FE-runbook | Runbook routing | platform-admin ops | F04, AF14 | Click paths verified |
| P0B-FE-time | Absolute timestamps | i18n formatting | F08,F11 | API + UI show timezone |
| P0B-FE-refresh | Polling dedup | — | F20, AF16 | Network trace |
| P0B-FE-ux | Signals duplication UI | — | F06,F13,F21,F26 | UX sign-off inputs |
| P0B-BE-persistence | Incident model | platform-admin | F23, AF09 | Design gap report |
| P0B-BE-time | Timestamp provenance | synq projection | F11,F08 | ROOT_CAUSE per type |
| P0B-BE-diagnostics | Diagnostics contract | platform-admin | F12,F15-F17 | Payload fixtures |
| P0B-BE-health | Aggregation semantics | shared evaluator | F14,F18,F25, AF03 | Decision inputs for P1 |
| P0B-BE-semantics | Signals vs incidents | platform-ops.service | F06,F21 | Owner decision prep |
| P0B-BE-telemetry | Vehicle attribution | DIMO authority | F15 | MCP-verified samples |
| P0B-BE-processing | Queue/job linkage | observability | F16 | Drawer deep links |
| P0B-XWS-dashboard | Dashboard boundary | plan pack | F09, AF05 | Signed matrix |
| P0B-XWS-billing | Billing detail | Billing authority | F17 | Drift row API design |
| P0B-XWS-integ | Integration lifecycle | integrations | F22 | Row coverage vs UI |
| P0B-OBS | Grafana/AM/Prom | observability memos | F05, AF12 | Live probes read-only |
| P0B-SEC | Authz for diagnostics | P2B evidence | F12 partial | Threat review |
| P0B-PROD | Production parity | DSRG | All UI findings | SHA-tagged repro |
| P0B-TEST | Regression gaps | — | — | Test plan merged |

Each P0B domain must produce: evidence files in `19_`, updated finding classification, and explicit **BLOCKED** rows where Owner decision required.