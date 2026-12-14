# STI P1 — Owner observation revalidation

**Context:** F.S Mobility Services — **no data mutation** in STI-P1.

| ID | STI relevance | Disposition | Evidence |
|----|---------------|-------------|----------|
| OBS-001 | Stripe mirror vs MA cancelled display | **PARTIALLY_CONFIRMED** | Status mapper + webhook/outbox ping-pong risk (STI-F002, F021); SUB owns display SSOT |
| OBS-002 | Product assign while cancelled | **OUTSIDE_STI_AUTHORITY_WITH_EXPLICIT_HANDOFF** | Products assign verified no Stripe; SUB + HF-004 |
| OBS-003 | Dual-plane inconsistency | **OUTSIDE_STI_AUTHORITY_WITH_EXPLICIT_HANDOFF** | SUB primary |
| OBS-004 | Individual commercial conditions | **OUTSIDE_STI_AUTHORITY_WITH_EXPLICIT_HANDOFF** | SUB lifecycle |
| OBS-005 | Org discounts incl. 100% | **PARTIALLY_CONFIRMED** | No Stripe coupon projection (STI-F004); SUB owns intent |
| OBS-006 | Drawer vs org detail | **OUTSIDE_STI_AUTHORITY_WITH_EXPLICIT_HANDOFF** | SUB UX |
| OBS-007 | MA payment methods | **CONFIRMED (repository)** | **STI:** backend PM routes; `BillingPaymentMethodsTab` unmounted (STI-F011). **SUB:** MA shell UX. |
| OBS-008 | Slow org billing | **BLOCKED_BY_RUNTIME_EVIDENCE** | Cache exists; no measured trace in P1 |
| OBS-009 | Invoices fail to open | **PARTIALLY_CONFIRMED (repository)** | **STI:** mirror/hosted URL/error code (STI-F012–F015). **SUB:** tenant drawer + error presentation. F.S Mobility **not** runtime-reproduced. |
| OBS-010 | Add payment method | **CONFIRMED (repository)** | **STI:** portal-only tenant UX; SetupIntent API unused in UI (STI-F010). **SUB:** product choice portal vs embedded SetupIntent. |
| OBS-011 | Not production-ready | **PARTIALLY_CONFIRMED** | Holistic; STI contributes provider-sync gaps |

**Totals:** 11 applicable cross-workstream; **6** with STI code trace disposition above.
