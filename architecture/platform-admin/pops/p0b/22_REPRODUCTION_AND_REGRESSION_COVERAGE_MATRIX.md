# POPS-P0B — Reproduction and regression coverage matrix

**Inherited scenarios:** 30 (`p0a/13_`).

| # | Scenario | P0B classification | Evidence |
|---|----------|-------------------|----------|
| 1 | Initial nav POPS | CODE_VERIFIED_ONLY | URL default overview; tabs absent |
| 2 | Open drawer (overview) | CODE_VERIFIED_ONLY | Nav to incidents |
| 3 | Close drawer | NEEDS_RUNTIME | replaceState wired |
| 4 | Problems disappear | **EXECUTED_FAIL** (code path) | Section change — F03 |
| 5 | Multiple incidents | NEEDS_RUNTIME | |
| 6 | Dashboard → POPS | CODE_VERIFIED_ONLY | AC20 tests |
| 7 | Runbook click | CODE_VERIFIED_ONLY | Broken relative URL |
| 8 | Grafana Ops | CODE_VERIFIED_ONLY | No Grafana ops link |
| 9 | Core service details | CODE_VERIFIED_ONLY | Chip navigation |
| 10 | Processing details | CODE_VERIFIED_ONLY | URL tab |
| 11 | Browser back | CODE_VERIFIED_ONLY | popstate |
| 12 | Forward | NEEDS_RUNTIME | |
| 13 | Direct URL | CODE_VERIFIED_ONLY | url.test |
| 14 | Deep-link F5 | NEEDS_RUNTIME | |
| 15 | Full reload | NEEDS_RUNTIME | |
| 16 | Auto poll 60s | CODE_VERIFIED_ONLY | hooks |
| 17 | Manual refresh | CODE_VERIFIED_ONLY | |
| 18 | Duplicate refresh | **EXECUTED_FAIL** (code) | Two buttons |
| 19 | Scroll preservation | NEEDS_RUNTIME | |
| 20 | incidentId in URL | CODE_VERIFIED_ONLY | |
| 21 | Sticky overlap mobile | BLOCKED | No device — F24 |
| 22 | Mobile table overflow | CODE_VERIFIED_ONLY | DataTable overflow |
| 23 | Drawer responsive | NEEDS_RUNTIME | |
| 24 | Nav parity tabs | **EXECUTED_FAIL** (code) | tabs missing |
| 25 | Loading/error | CODE_VERIFIED_ONLY | ErrorState |
| 26 | Empty diagnostics | **EXECUTED_FAIL** (code) | F12 |
| 27 | Stale hint | CODE_VERIFIED_ONLY | |
| 28 | Permission restricted | CODE_VERIFIED_ONLY | P2B HTTP (not re-run) |
| 29 | Language switch | **EXECUTED_FAIL** (code) | Hub DE |
| 30 | Dashboard round-trip | NEEDS_RUNTIME | |

### Totals

| Class | Count |
|-------|------:|
| CODE_VERIFIED_ONLY | 16 |
| EXECUTED_FAIL (static/code) | 5 |
| NEEDS_RUNTIME | 8 |
| BLOCKED | 1 |

**EXECUTED_PASS (runtime UI):** 0 — production UI repro not performed.

### Automated tests executed (P0B)

- Backend Jest: **78 passed** (platform-ops / operational / dashboard pattern)
- Frontend unit tests cited by sub-agent: **21 passed** (not re-run in coordinator shell)

### Regression gaps

Playwright/E2E for F03, F04, F12, i18n, mobile — recommended in P1/P2 plans; **not added** in P0B (docs-only).