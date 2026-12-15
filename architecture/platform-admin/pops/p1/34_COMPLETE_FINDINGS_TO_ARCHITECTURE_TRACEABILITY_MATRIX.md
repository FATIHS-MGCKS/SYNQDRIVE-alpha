# POPS-P1 — Complete findings to architecture traceability matrix

**Source register:** `p0b/03_COMPLETE_FINDINGS_REGISTER.md`  
**Binding decisions:** INC-01 … SEC-01 (`02_`)  
**P0B conflicts:** XWS-01..04 (`p0b/06_`, `14_`)

> The P0B register summary cites **53** register rows (including duplicate cross-references). The markdown tables enumerate **57** unique finding IDs — all are traced below.

## Legend — disposition

| Disposition | Meaning |
|-------------|---------|
| ADDRESS_IN_P2 | Legacy label — means **planned in P2 master plan**; **implement + verify in authorized P3+** (`00_WORKSTREAM_PHASE_BOUNDARIES.md`) |
| ADDRESS_IN_P3PLUS | Direct implementation obligation post–plan admission |
| MITIGATED_BY_ARCHITECTURE | P1 spec defines target; P2 proves conformance |
| DUPLICATE_REFERENCE | Same remediation as referenced ID |
| NO_ADDITIONAL_WORK | Duplicate cross-reference only |
| VERIFY_IN_P2 | P0B unverified; explicit test in P2 |
| DOC_ONLY_P2 | Documentation update during implementation |
| OUT_OF_SCOPE_P1 | Intentionally not in P1 docs scope |
| ACCEPT_WITH_POLICY | Owner architecture accepts with explicit rule |

## Traceability matrix

| ID | P0B class (summary) | Disposition | Owner decision(s) | Target component / spec | Future implementation obligation | Regression test |
|----|---------------------|-------------|-------------------|-------------------------|----------------------------------|-----------------|

| **F01** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | I18N-01 | frontend Ops shell + backend message refs | Replace DE/EN hardcoding with semantic refs across hub | frontend i18n:check + ops snapshot test |
| **F02** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | I18N-01, NAV-02 | Ops tab list a11y | Add `tabsAriaLabel` via nine-locale keys | a11y unit test / axe on ops tabs |
| **F03** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | NAV-01 | Drawer routing | URL contract preserves context; remove section-only navigate | 19_ regression scenarios |
| **F04** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | RUN-01 | Runbook delivery | Safe registry-backed runbook routes | E2E open runbook from incident |
| **F05** | PARTIAL | ADDRESS_IN_P2 | NAV-02, OBS-01 | Five-tab IA | Complete observability + IA gaps in tab 5 | Route coverage test opsTab=* |
| **F06** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | NAV-02, INC-01 | Single incident inventory | Unify BE duplicate + FE dual lists via canonical API | List parity BE/FE test |
| **F07** | DESIGN_LIMITATION | MITIGATED_BY_ARCHITECTURE | INC-01 | Incident Authority persistence | Projection summaries → persisted entities + events | M1 dual-read inventory |
| **F08** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | INC-02, I18N-01 | Timestamp UI | Locale absolute+relative time display | Drawer timestamp golden |
| **F09** | ARCHITECTURAL_INCONSISTENCY | MITIGATED_BY_ARCHITECTURE | XWS-01 | Shared read API | Dashboard boundary via OperationalIncidentReadV1 | 14_ parity test |
| **F10** | PARTIAL | ADDRESS_IN_P3PLUS | NAV-02 | Overview UX | Align with UI-8.3 per five-tab IA | **Mandatory** visual + functional regression (desktop/tablet/mobile per `36_`) |
| **F11** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | INC-02 | Ingestion timestamps | Ban compose-clock billing onset | 10_ billing onset test |
| **F12** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | INC-03 | Diagnostic Orchestrator | Real providers; remove empty stub/filter | Provider contract test |
| **F13** | DESIGN_LIMITATION | MITIGATED_BY_ARCHITECTURE | INC-02 | Event chronology | Timeline from incident_event not duplicated summary | Event stream test |
| **F14** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | HEALTH-01 | Health Authority | Unify worker vs alert dimensions | 16_ aggregation golden |
| **F15** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | INC-03 | Monitoring/Telemetry providers | vehicleId on read model + diagnostics | Alert-with-vehicle fixture |
| **F16** | PARTIAL | ADDRESS_IN_P2 | INC-03, NAV-02 | Queue diagnostic provider | Queue context in drawer via domain ref | Queue incident drawer test |
| **F17** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | INC-03 | BillingProvider | Expose drift row samples redacted | Billing diagnostic fixture |
| **F18** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | HEALTH-01 | Health dimension UX | Explain unknown edge states | Dimension tooltip test |
| **F19** | PARTIAL | ADDRESS_IN_P2 | NAV-02, NAV-01 | Incidents table responsive | Sticky column + overflow | Viewport test |
| **F20** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | NAV-02, 27_ | Poll scheduler | Single coordinated refresh | Timer duplication test |
| **F21** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | — | — | See F06 | Same as F06 |
| **F22** | PARTIAL | ADDRESS_IN_P2 | HEALTH-01, 17_ | Integration contract | IntegrationOperationalReadV1 | Integration tab contract test |
| **F23** | CONFIRMED_CAPABILITY_GAP | MITIGATED_BY_ARCHITECTURE | INC-01 | Incident persistence | PostgreSQL incident store P2 | Persistence integration test |
| **F24** | UNVERIFIED | VERIFY_IN_P2 | NAV-01, 20_ | Mobile layout | Execute overlap tests | Manual/Playwright mobile |
| **F25** | ARCHITECTURAL_INCONSISTENCY | MITIGATED_BY_ARCHITECTURE | HEALTH-01 | Health aggregation | Remove computeGlobalState authority | Health snapshot test |
| **F26** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | HEALTH-01, I18N-01 | Overview presentation | Separate title styling from severity semantics | UI snapshot |
| **AF01** | CONFIRMED_DEFECT | DUPLICATE_REFERENCE | I18N-01 | See F02 | Same remediation as F02 | Same as F02 |
| **AF02** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | XWS-01 | Support ingestion adapter | Wire support stats; remove hardcoded 0 | 14_ XWS-02 test |
| **AF03** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | HEALTH-01 | Health dimension unknown | Document+display edge unknown | 16_ copy test |
| **AF04** | PARTIAL | DOC_ONLY_P2 | XWS-01 | MAD plan alignment | Update MAD docs during adapter work | Doc review checklist |
| **AF05** | ARCHITECTURAL_INCONSISTENCY | MITIGATED_BY_ARCHITECTURE | XWS-01, HEALTH-01 | Action Center reader | Full health snapshot input | 14_ XWS-03 test |
| **AF06** | PARTIAL | OUT_OF_SCOPE_P1 | — | Production deploy | No P1 prod SSH | Track in deploy ledger |
| **AF07** | PARTIAL | ADDRESS_IN_P2 | NAV-02 | Overview cards | Align overview slice with health summary | Overview card test |
| **AF08** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | INC-03 | MonitoringProvider | Clickable signals → incidents/drawer | Signal navigation test |
| **AF09** | CONFIRMED_CAPABILITY_GAP | MITIGATED_BY_ARCHITECTURE | INC-01 | Lifecycle persistence | Persist lifecycleStatus not always open | 06_ state test |
| **AF10** | INTENTIONAL_BEHAVIOR | MIGRATE_M2 | XWS-01 | Legacy dashboard | Retire via 33_ migration | Adapter deprecation test |
| **AF11** | PARTIAL | DOC_ONLY_P2 | — | Stale baseline docs | Refresh on P2 merge | N/A |
| **AF12** | PARTIAL | ADDRESS_IN_P2 | OBS-01 | Grafana deep links | Complete 25_ implementation | Grafana link test |
| **AF13** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | NAV-02, INC-03 | Ops contract vs hub | Contract tests for PlatformOpsService vs API | Contract snapshot |
| **AF14** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | — | — | See F04 | Same as F04 |
| **AF15** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | OBS-01 | Grafana actions | Server-generated deep links | 25_ link target test |
| **AF16** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | — | — | See F20 | Same as F20 |
| **AF17** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | — | — | See F23 | Same as F23 |
| **P0B-AF01** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | INC-02 | Incident read API | Detail fetch must not recompose timestamps | GET stability test |
| **P0B-AF02** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | HEALTH-01, 27_ | Health read model | Implement isStale on PlatformHealthReadV1 | Staleness unit test |
| **P0B-AF03** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | — | — | See AF02 | Same as AF02 |
| **P0B-AF04** | ARCHITECTURAL_INCONSISTENCY | MITIGATED_BY_ARCHITECTURE | XWS-01 | Billing ingestion bilateral | Single writer; unblock KPI port | 14_ XWS-01 test |
| **P0B-AF05** | DESIGN_LIMITATION | ACCEPT_WITH_POLICY | INC-01 | Billing ingestion rules | missingPaymentMethods policy explicit in ingestion | Billing policy test |
| **P0B-AF06** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | — | — | See F06 | Same as F06 |
| **P0B-AF07** | ARCHITECTURAL_INCONSISTENCY | ADDRESS_IN_P2 | HEALTH-01 | Resilience evaluator wiring | Null resilience input handling vs incidents | Resilience dimension test |
| **P0B-AF08** | CONFIRMED_CAPABILITY_GAP | ADDRESS_IN_P2 | INC-03 | MonitoringProvider | Vehicle on DTO for poll alerts | Vehicle fixture test |
| **P0B-AF09** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | — | — | See F04 | Same as F04 |
| **P0B-AF10** | CONFIRMED_CAPABILITY_GAP | MITIGATED_BY_ARCHITECTURE | INC-03 | MonitoringProvider | Populate relatedEntities/alerts | Diagnostic bundle test |
| **P0B-AF11** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | I18N-01 | Projection elimination | Remove DE hardcoded projection strings M3 | i18n backend catalog test |
| **P0B-AF12** | DUPLICATE_CROSS_REFERENCE | NO_ADDITIONAL_WORK | — | — | See AF03 | Same as AF03 |
| **P0B-AF13** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | NAV-02, 27_ | Frontend poll guard | No overview poll when off-overview | Visibility poll test |
| **P0B-AF14** | CONFIRMED_DEFECT | ADDRESS_IN_P2 | I18N-01 | Status chip i18n | Localize severity/state enums in UI | Locale snapshot all 9 |

## Cross-cutting conflict mapping

| P0B conflict | Related findings | Owner decision | Spec |
|--------------|------------------|----------------|------|
| XWS-01 | P0B-AF04, F09, F17 | XWS-01 | `14_` |
| XWS-02 | AF02, P0B-AF03 | XWS-01 | `14_` |
| XWS-03 | AF05 | XWS-01, HEALTH-01 | `14_`, `15_` |
| XWS-04 | F25, F18, F14 | HEALTH-01 | `16_` |

## Coverage attestation

| Metric | Value |
|--------|------:|
| Unique finding IDs traced | 57 |
| P0B register cited total (incl. duplicates) | 53 |
