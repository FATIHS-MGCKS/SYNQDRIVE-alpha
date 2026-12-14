# POPS-P0B — Frontend navigation and state audit

**Method:** Static analysis + unit tests (`platform-ops-url`, `master-nav-url`, engineering-hub-header contract). **No runtime Master Admin session.**

## Confirmed defects

| Finding | Mechanism |
|---------|-----------|
| **F03** | `onOpenIncident` → `section: 'incidents'` — overview unmounts |
| **F02 / AF01** | Missing `tabsAriaLabel` — no `MasterPageTabs` |
| **F04 / AF14** | Raw `runbookUrl` href |
| **F01** | Hardcoded DE/EN mix |
| **F12** | Drawer omits `serviceId`/`timestamp` |
| **F20 / AF16** | Duplicate refresh + overlapping polls |
| **F06/F21** | Duplicate incident + critical signal lists |
| **F26** | “Kritische Signale” + English severity chips |

## Design vs defect

| Behavior | Classification |
|----------|----------------|
| Incident deep link via `incidentId` query | **INTENTIONAL** |
| Opening from overview switches section | **CONFIRMED_DEFECT** vs Owner expectation |
| `popstate` URL resync | **INTENTIONAL** |

## 30 scenarios

See `22_REPRODUCTION_AND_REGRESSION_COVERAGE_MATRIX.md`.