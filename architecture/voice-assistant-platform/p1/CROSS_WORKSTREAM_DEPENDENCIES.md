# VAI P1 — cross-workstream dependencies

**Isolation:** P1 modifies only `architecture/voice-assistant-platform/` (+ ledger rows). No other workstream code.

| Workstream | Canonical authority | VAI interface need | Contract today | Blocking? | Admission gate |
|------------|---------------------|-------------------|----------------|------------|----------------|
| **Billing & Pricebook** | Platform billing module + Pricebook | `addon.voice_agent` SKU, Stripe prices, subscription lifecycle | Partial — mapping **DEFERRAL-05** | **Yes** for paid launch | Owner ODC-VAI-005, COM-10 |
| **Communication Center** | CC thread + projection | Voice → CC projection; no duplicate write | C4/C9 adapters exist | Medium — COL-01 | CC contract freeze |
| **Master Admin** | Master shell + FEUX | Voice Infrastructure Control Center nav | Partial — debug UI | No for architecture | ODC-VAI-004 |
| **IAM / Users** | IAM + permissions | RBAC keys + step-up MFA for secrets | Exists | No | Entitlement guard P2 |
| **Organizations** | Org lifecycle | Tenant scope, suspend | Exists | No | — |
| **Rental Bookings** | Rental domain | `VOICE_BOOKING_READ_PORT`; writes via Rental services | Read port exists | For MCP writes | ODC-VAI-007 |
| **Email / EMI** | EMI | Indirect — no voice coupling in P1 | N/A | No | — |
| **WhatsApp / WBI** | WBI | Parallel comm channel — no merge | N/A | No | — |
| **Platform infra** | Redis, BullMQ, PM2 | Webhook processor, locks | Exists | No | Multi-instance tests |
| **DSRG** | Deploy runbook | Production activation, drift | E-P0-05 drift | **Yes** for prod | ODC-VAI-002, DEFERRAL-01 |
| **Merge Orchestration** | MOI | PR/CI policy only | Active | No | Exact-head CI |

## Preserved conflicts

| ID | Note |
|----|------|
| X-02 | CC owns operational conversation UX; Voice owns runtime + metering |
| COL-02 | Minute ledger vs Stripe — resolved **proposed** via reconciliation layer |

## Dependency matrix (consolidated)

| Dep ID | Consumer | Owner | Capability | Availability | Severity | Blocking phase | Evidence |
|--------|----------|-------|------------|--------------|----------|----------------|----------|
| VAI-DEP-01 | VAI commercial | Billing/Pricebook | Stripe SKU + price sync | Partial (DEFERRAL-05) | High | Paid package beyond EUR 0 | RO-VAI-04 |
| VAI-DEP-02 | VAI org UX | Communication Center | CC projection + channel nav | Implemented partial | Medium | COM-07 rollout | Playwright CC voice |
| VAI-DEP-03 | VAI tools | Rental | Booking/customer write ports | Read port only | Medium | ODC-VAI-007 writes | Rental contract |
| VAI-DEP-04 | VAI i18n | Platform i18n | 9-locale dictionaries | Partial debt F-P1-007 | Medium | Master/org UX | `i18n:check` |
| VAI-DEP-05 | VAI topology | Twilio/EL | Live inventory | DEFERRAL-03 | High | Binding EL-native activation | RO-VAI-03 |
| VAI-DEP-06 | VAI activation | DSRG | Deploy + flag baseline | DEFERRAL-01/04 | High | Production NO-GO lift | RO-VAI-01 |
| VAI-DEP-07 | VAI patterns | EMI/WBI | Reusable channel activation | Future | Low | Cross-channel reuse doc only | — |
| VAI-DEP-08 | VAI AI scope | Mistral workstream | Separate intelligence | Out of scope | Low | — | Owner boundary |

## Blockers for production (not P1 documentation certification)

- DEFERRAL-01..06 **OPEN_DEFERRED**
- ODC-VAI-001 **binding topology activation** conditional on deferrals + staged certification
- **CURRENT_PRODUCTION_READINESS=NO-GO**
- **Implementation / P2 NOT AUTHORIZED**