# HM-P1 finding disposition register (28/28 accounted)

| Field | Value |
|-------|-------|
| **Phase** | HM-P1 deliverable 4 |
| **Source register** | [`../plans/P0_FINDINGS.md`](../plans/P0_FINDINGS.md) |
| **Plan disposition** | Master plan §5 matrix (normative phase targets) |

| ID | P1 disposition | Normative contract / evidence | Next phase |
|----|----------------|--------------------------------|------------|
| HM-F-001 | **TRACKED → P2** | NC-02.2 | HM-P2 config validation |
| HM-F-002 | **TRACKED → P2** | NC-11, NC-02 | HM-P2 sandbox guard |
| HM-F-003 | **OPEN_GAP** | [`PROVIDER_CONTRACT_PIN_P1_REFRESH_2026-12-10.md`](PROVIDER_CONTRACT_PIN_P1_REFRESH_2026-12-10.md) | P8 commercial evidence |
| HM-F-004 | **DEFERRED_BY_OWNER_SCOPE** | NC-06.4; plan §3.5 | HM-P5 / Rental redesign |
| HM-F-005 | **TRACKED → P4** | NC-06.2 | HM-P4 ClickHouse |
| HM-F-006 | **TRACKED → P3** | NC-04 | HM-P3 canonical flag path |
| HM-F-007 | **DOCUMENTED_INTENTIONAL** | NC-10.2 | HM-P7 billing cert |
| HM-F-008 | **TRACKED → P2** | NC-03.1 | HM-P2 webhook |
| HM-F-009 | **TRACKED → P1/P2** | NC-01 consolidation plan | HM-P2 implementation |
| HM-F-010 | **CLOSED** | NC-08; P5 implementation [#2814](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2814) `3170b4e5` | Repository repair on `main`; P8 credentialed proof separate |
| HM-F-011 | **DEFERRED_BY_OWNER_SCOPE** | NC-06.4 | HM-P5 |
| HM-F-012 | **CLOSED (P8-B read-only scope)** | [`HM_P8B_PRODUCTION_READ_ONLY_AUDIT_2026-12-22.md`](HM_P8B_PRODUCTION_READ_ONLY_AUDIT_2026-12-22.md) | P8-D credentialed proof separate |
| HM-F-013 | **TRACKED → P7** | [`P1_CI_HARNESS_INVENTORY_2026-12-10.md`](P1_CI_HARNESS_INVENTORY_2026-12-10.md) | HM-P7 |
| HM-F-014 | **TRACKED → P2** | NC-05.3 | HM-P2 guard |
| HM-F-015 | **DOCUMENTED_LANDMINE** | NC-10.3 | No arm in any phase without Owner |
| HM-F-016 | **TRACKED → P2** | NC-02.3 | HM-P2 MQTT |
| HM-F-017 | **TRACKED → P6** | NC-03 legacy route | HM-P6 UI |
| HM-F-018 | **TRACKED → P6** | NC-09 | HM-P6 |
| HM-F-019 | **TRACKED → P6** | NC-09.3 | HM-P6 i18n |
| HM-F-020 | **TRACKED → P7** | harness inventory | HM-P7 |
| HM-F-021 | **CLOSED** | registry `AUDIT_IN_PROGRESS` | — |
| HM-F-022 | **PARTIAL_PIN** | P1 provider refresh | P2/P4 schema tests |
| HM-F-023 | **OPEN (gate 10)** | [`HM_P8C_DEPLOY_ATTESTATION_2026-12-21.md`](HM_P8C_DEPLOY_ATTESTATION_2026-12-21.md); gates 1–9 partial/met | HM-P8-D simulator smoke |
| HM-F-024 | **MITIGATED** | ACTIVE_RUNTIME_INVENTORY | — |
| HM-F-025 | **TRACKED → P2** | NC-03 | HM-P2 |
| HM-F-026 | **TRACKED → P2** | NC-03.2 | HM-P2 |
| HM-F-027 | **TRACKED → P2** | NC-03.3 | HM-P2 |
| HM-F-028 | **TRACKED → P7** | NC-03 tests | HM-P7 |

**HM-OWN-31 satisfaction @ P1:** all 28 findings have explicit disposition rows; **not** claimed fixed.

## HM-OWN-01 … HM-OWN-36

Each HM-OWN maps to master plan §1 table and NC-01..NC-11 sections in [`P1_NORMATIVE_CONTRACTS_2026-12-10.md`](P1_NORMATIVE_CONTRACTS_2026-12-10.md). Register [`OWNER_DECISION_REGISTER_HM_OWN_01_36.md`](../decisions/OWNER_DECISION_REGISTER_HM_OWN_01_36.md) unchanged — direction only.