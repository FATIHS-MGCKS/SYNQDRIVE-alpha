# POPS-P0A — Mobile & navigation reproduction matrix (P0B scope)

**P0A execution:** Scenarios **prepared**, not executed on production (no signed-in Master Admin session). **Not claimed reproduced.**

| # | Scenario | Entry | Expected (doc) | P0A | Automated test |
|---|----------|-------|----------------|-----|----------------|
| 1 | Initial nav to POPS | Sidebar | Overview loads | UNVERIFIED | E2E partial (#2710 contrast) |
| 2 | Open incident drawer | Overview row | Drawer opens | CODE path via incidents section | None |
| 3 | Close incident drawer | Incidents tab | Drawer closes | UNVERIFIED | None |
| 4 | Active problems disappear | Close drawer | Summary remains | **CODE:** leaves overview on open | None |
| 5 | Multiple incidents | Incidents | Sequential open | UNVERIFIED | None |
| 6 | Dashboard attention → POPS | Dashboard | Correct params | AC20 unit tests | p2a scenarios |
| 7 | Runbook click | Drawer | Actionable runbook | CODE: broken URL | None |
| 8 | Grafana Ops | Unknown label | External/dashboard | UNVERIFIED | None |
| 9 | Core service details | Domain chip | Services | CODE | None |
| 10 | Processing details | Nav | Processing tab | CODE | None |
| 11 | Browser back | Any | State restore | popstate wired | url.test |
| 12 | Forward | Any | UNVERIFIED | None |
| 13 | Direct URL | Bookmark | Deep link | url.test | |
| 14 | Deep-link refresh | F5 | State restore | UNVERIFIED | None |
| 15 | Full reload | F5 | UNVERIFIED | None |
| 16 | Auto polling 60s | Hub | Data refresh | CODE | None |
| 17 | Manual refresh | Button | Refetch | CODE | None |
| 18 | Duplicate refresh | Two buttons | Same fetch | CODE | None |
| 19 | Scroll preservation | Drawer | UNVERIFIED | None |
| 20 | Selected incident URL | incidentId | UNVERIFIED | None |
| 21 | Sticky header overlap | Mobile scroll | F24 | UNVERIFIED | None |
| 22 | Mobile table overflow | Tables | Horizontal scroll | PARTIAL code | None |
| 23 | Drawer responsive | Mobile | UNVERIFIED | None |
| 24 | Desktop/mobile nav parity | Sections | Tab UI missing | CODE | None |
| 25 | Loading/error recovery | API fail | ErrorState | CODE | None |
| 26 | Empty diagnostics | Drawer | F12 | CODE | None |
| 27 | Stale data hint | 5min | MasterStaleDataHint | CODE | None |
| 28 | Permission-restricted | Non-admin | 403 | P2B.1 tests | HTTP integration |
| 29 | Language switch | 9 locales | Hub stays DE | CODE debt | None |
| 30 | Dashboard round-trip | POPS → Dashboard | UNVERIFIED | None |

**P0B completion criteria:** Each row marked REPRODUCED or ROOT_CAUSE_VERIFIED with artifact path in `19_EVIDENCE_INDEX.md`.