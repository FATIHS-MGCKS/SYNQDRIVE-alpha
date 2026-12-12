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

## Blockers for production (not P1 merge)

- DEFERRAL-01..06 open
- ODC-VAI-001..008, ODC-VAI-COM-01..13 pending
- **CURRENT_PRODUCTION_READINESS=NO-GO**