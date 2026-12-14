# POPS-P0B — Complete findings register

**All inherited IDs retained.** P0B adds independent **classification** and **root cause** where verified.

### Legend

`CONFIRMED_DEFECT` · `CONFIRMED_CAPABILITY_GAP` · `ARCHITECTURAL_INCONSISTENCY` · `DESIGN_LIMITATION` · `INTENTIONAL_BEHAVIOR` · `DUPLICATE_CROSS_REFERENCE` · `PARTIAL` · `UNVERIFIED` · `BLOCKED` · `NOT_APPLICABLE`

## Inherited Owner findings (POPS-F01–F26)

| ID | P0B class | Root cause (summary) | Owner |
|----|-----------|----------------------|-------|
| F01 | CONFIRMED_DEFECT | Hardcoded DE/EN in hub | POPS |
| F02 | CONFIRMED_DEFECT | Missing `tabsAriaLabel` | POPS |
| F03 | CONFIRMED_DEFECT | `navigate({ section: 'incidents' })` | POPS |
| F04 | CONFIRMED_DEFECT | Relative `docs/` runbook URLs | POPS/Platform Admin |
| F05 | PARTIAL | IA + observability nav gaps | POPS |
| F06 | CONFIRMED_DEFECT | BE duplicate + FE dual lists | POPS |
| F07 | DESIGN_LIMITATION | Projection summaries only | POPS |
| F08 | CONFIRMED_CAPABILITY_GAP | Relative time only | POPS |
| F09 | ARCHITECTURAL_INCONSISTENCY | Dashboard boundary | Shared |
| F10 | PARTIAL | UX vs UI-8.3 | POPS |
| F11 | CONFIRMED_DEFECT | Compose-time billing timestamps | POPS |
| F12 | CONFIRMED_DEFECT | Stub diagnostics + FE filter | POPS |
| F13 | DESIGN_LIMITATION | Timeline copy | POPS |
| F14 | ARCHITECTURAL_INCONSISTENCY | Worker vs alert dimensions | POPS |
| F15 | CONFIRMED_CAPABILITY_GAP | No vehicle on incident DTO | POPS |
| F16 | PARTIAL | Queue context not in drawer | POPS |
| F17 | CONFIRMED_CAPABILITY_GAP | Drift count only | Billing + POPS |
| F18 | DESIGN_LIMITATION | `edge: unknown` | POPS |
| F19 | PARTIAL | Table overflow code only | POPS |
| F20 | CONFIRMED_DEFECT | Duplicate refresh/poll | POPS |
| F21 | DUPLICATE_CROSS_REFERENCE | F06 | POPS |
| F22 | PARTIAL | Integration contract gaps | Shared |
| F23 | CONFIRMED_CAPABILITY_GAP | No persistence | POPS |
| F24 | UNVERIFIED | Mobile overlap | POPS |
| F25 | ARCHITECTURAL_INCONSISTENCY | `computeGlobalState` OR logic | POPS |
| F26 | CONFIRMED_DEFECT | Title vs warning severities | POPS |

## Inherited additional (POPS-AF01–AF17)

| ID | P0B class | Notes |
|----|-----------|-------|
| AF01 | CONFIRMED_DEFECT | Same as F02 |
| AF02 | CONFIRMED_DEFECT | support hardcoded 0 |
| AF03 | CONFIRMED_DEFECT | edge unknown |
| AF04 | PARTIAL | DOC drift MAD plan |
| AF05 | ARCHITECTURAL_INCONSISTENCY | Action Center stub |
| AF06 | PARTIAL | Prod behind main — not re-SSH |
| AF07 | PARTIAL | Overview slice vs summary |
| AF08 | CONFIRMED_CAPABILITY_GAP | Signals not clickable |
| AF09 | CONFIRMED_CAPABILITY_GAP | state always open |
| AF10 | INTENTIONAL_BEHAVIOR | Legacy parallel dashboard |
| AF11 | PARTIAL | Stale baseline doc |
| AF12 | PARTIAL | Draft Grafana PR |
| AF13 | CONFIRMED_DEFECT | Contract vs hub |
| AF14 | DUPLICATE_CROSS_REFERENCE | F04 |
| AF15 | CONFIRMED_DEFECT | Grafana path not link |
| AF16 | DUPLICATE_CROSS_REFERENCE | F20 |
| AF17 | DUPLICATE_CROSS_REFERENCE | F23 |

## New P0B findings (POPS-P0B-AF01–AF12)

| ID | Title | Class | Owner |
|----|-------|-------|-------|
| P0B-AF01 | Detail fetch recomposes timestamps | CONFIRMED_DEFECT | POPS |
| P0B-AF02 | `isStale` always false on ops | CONFIRMED_CAPABILITY_GAP | POPS |
| P0B-AF03 | DUPLICATE_CROSS_REFERENCE AF02 | — | — |
| P0B-AF04 | Action Center vs Ops billing parity | ARCHITECTURAL_INCONSISTENCY | Shared |
| P0B-AF05 | missingPaymentMethods no incident | DESIGN_LIMITATION | POPS |
| P0B-AF06 | DUPLICATE_CROSS_REFERENCE F06 | — | — |
| P0B-AF07 | Evaluator resilience null vs incidents | ARCHITECTURAL_INCONSISTENCY | POPS |
| P0B-AF08 | Poll alert vehicle not on DTO | CONFIRMED_CAPABILITY_GAP | POPS |
| P0B-AF09 | DUPLICATE_CROSS_REFERENCE F04 | — | — |
| P0B-AF10 | relatedAlerts always empty | CONFIRMED_CAPABILITY_GAP | POPS |
| P0B-AF11 | DE hardcoded incident strings in projection | CONFIRMED_DEFECT | POPS |
| P0B-AF12 | DUPLICATE_CROSS_REFERENCE AF03 | — | — |
| P0B-AF13 | Overview poll when off-overview | CONFIRMED_DEFECT | POPS |
| P0B-AF14 | Raw severity/state enums in UI | CONFIRMED_DEFECT | POPS |

### Counts

| Metric | Value |
|--------|------:|
| Inherited retained | 43 |
| New P0B-only rows (non-duplicate) | 10 |
| **Register rows** | 53 (incl. duplicate cross-refs) |