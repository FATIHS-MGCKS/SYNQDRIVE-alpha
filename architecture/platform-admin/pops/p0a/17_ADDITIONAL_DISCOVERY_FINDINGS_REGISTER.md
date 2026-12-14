# POPS-P0A — Additional discovery findings (beyond Owner F01–F26)

| ID | Description | Evidence | Severity | P0B |
|----|-------------|----------|----------|-----|
| POPS-AF01 | Primary hub sections not rendered as `MasterPageTabs` — missing `tabsAriaLabel` on `PlatformOpsHub` | CODE_VERIFIED `PlatformOpsHub.tsx` / `MasterPageHeader.tsx` | Medium | FE-nav |
| POPS-AF02 | `supportCriticalOpen: 0` hardcoded in ops context — support incidents suppressed vs legacy dashboard | CODE_VERIFIED `platform-ops.service.ts` | Medium | BE-parity |
| POPS-AF03 | `edge` domain permanently `unknown` | CODE_VERIFIED `buildDomains` | Low | BE-health |
| POPS-AF04 | PAD-CON-001 / consumer matrix still describe pre-P3-PR3 import direction | DOC drift | Low | DOC |
| POPS-AF05 | Action Center uses reduced health stub — incident set can diverge from Ops | CODE_VERIFIED reader path | High | XWS |
| POPS-AF06 | Production SHA behind `main` — Owner UI may not reflect latest fixes | SSH read-only | High | PROD |
| POPS-AF07 | `healthy` overview gate ignores `incidentSummary.count` when `activeIncidents` empty slice | CODE_VERIFIED overview DTO slice(0,5) vs summary | Medium | BE-API |
| POPS-AF08 | Critical signals list not clickable | CODE_VERIFIED overview tab | Low | FE-ux |
| POPS-AF09 | Incident `state` always `open` — no lifecycle | CODE_VERIFIED enricher | Medium | BE-model |
| POPS-AF10 | Legacy `GET /admin/dashboard/operational` still composes parallel fat DTO | CODE_VERIFIED | Medium | XWS |
| POPS-AF11 | `PRODUCTION_BASELINE.md` release SHA stale vs live VPS current | SSH vs doc | Low | DOC |
| POPS-AF12 | Open draft PRs (#1004 Grafana) not merged — observability UI promises vs prod | GitHub search | Medium | OBS |
| POPS-AF13 | Engineering hub header contract references PlatformOps pattern but hub omits `tabsAriaLabel` | Test contract mismatch | Low | FE |
| POPS-AF14 | Relative runbooks point at markdown not served by SPA | F04 related | High | FE |
| POPS-AF15 | Grafana panel path placeholder non-URL | CODE_VERIFIED service detail | Medium | FE |
| POPS-AF16 | Double 60s polling on hub + active tab | F20 related | Low | FE-perf |
| POPS-AF17 | No persisted incident audit trail for compliance questions | Architecture | Medium | BE |