# POPS-P0A — Independent discovery domains (A–H)

| Domain | Assignment | Status | Evidence |
|--------|------------|--------|----------|
| **A** Dashboard & cross-workstream | Master Dashboard plan, PAD-DEC, billing/integration workstreams | **COMPLETE** | `01_`, `02_`, `04_`, sub-agent A |
| **B** Backend & data authority | APIs, persistence, timestamps, cache | **COMPLETE** | `03_`, `08_`, sub-agent B |
| **C** Infrastructure & observability | Prom/Grafana/AM, workers, queues, backups | **COMPLETE** | `11_`, `12_`, `05_` |
| **D** Incident & diagnostic architecture | Lifecycle, severity, diagnostics | **COMPLETE** | `08_`, `10_`, `09_` |
| **E** Frontend, navigation & UX | Routes, drawers, mobile, refresh | **COMPLETE** | `07_`, `13_`, sub-agent E |
| **F** Integration lifecycle | Stripe, DIMO, comms providers | **COMPLETE** | `11_` |
| **G** Security & localization | IAM, MFA, 9 locales | **COMPLETE** | `14_`, `15_` |
| **H** Testing & certification | Test inventory, P0B prep, CI | **COMPLETE** | `13_`, `18_`, `00_` |

**Coordinator verification:** All domain conclusions reconciled against code paths cited in `16_` / `17_`; sub-agent outputs not adopted without file-level spot checks (runbook map, enrichIncidents, overview navigation).

## Open questions (carry to P0B)

1. Exact Owner click path labeled "Grafana Ops".
2. Whether F03 intended to keep overview visible under overlay-only drawer.
3. Production reconciliation drift count vs screenshot "7 discrepancies".
4. Whether disabled integrations should affect `globalPlatformState`.