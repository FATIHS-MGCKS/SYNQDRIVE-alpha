# SUB P1 — Historical findings revalidation

Source register: `../commercial-billing-e2e/CBE_P0_HISTORICAL_FINDINGS_REGISTER.md` (14 global HFs).

### Applicability (SUB P1)

| Metric | Value |
|--------|-------|
| `HISTORICAL_FINDINGS_APPLICABLE` | **10** |
| Applicable IDs | HF-004, HF-005, HF-006, HF-007 (partial), HF-008, HF-009, HF-011, HF-012, HF-013, HF-014 |
| Out of scope (named owner elsewhere) | HF-001, HF-002 (**STI**); HF-003 (**pricebook**); HF-010 (WBI doc boundary only — disposition recorded, not counted in applicable 10) |

`HISTORICAL_FINDINGS_TRACEABILITY`: **PASS** — one disposition row per applicable HF below.

| ID | SUB applicable | Evidence / disposition | SUB finding link |
|----|----------------|------------------------|------------------|
| HF-001 | **NO** (STI primary) | Not re-run; P1R baseline frozen 2026-12-08 | — |
| HF-002 | **NO** (STI) | Dead-letter count deferred to STI P1 | — |
| HF-003 | **NO** (pricebook) | Publish 500 regression owned by pricebook stream | — |
| HF-004 | **YES** | **CONFIRMED** operational vs commercial dual path | SUB-F-001 |
| HF-005 | **YES** | **CONFIRMED** P7 cert merged; deploy not authorized | SUB-F-027 |
| HF-006 | **YES** | **CONFIRMED** draft #974 NO-GO open | SUB-F-027 |
| HF-007 | **YES** (partial) | Open 2B drafts; SUB/STI split per topic — lifecycle/guards subset **still open** | SUB-F-005, SUB-F-006 |
| HF-008 | **YES** (boundary) | KPI amendment plan integrity **preserved**; PENDING_EFFECTIVE | Plan integrity registers |
| HF-009 | **YES** (boundary) | Billing module registry header stale note **acknowledged**; validator passes | SUB scope matrix |
| HF-010 | **NO** (doc-only) | WBI matrix vs registry — informational; WhatsApp maintainer | — |
| HF-011 | **YES** | **CONFIRMED** active legacy `POST /billing/subscriptions` | SUB-F-005 |
| HF-012 | **YES** | **CONFIRMED** competing assign paths | SUB-F-004 |
| HF-013 | **YES** | **CONFIRMED** no tenant Playwright | SUB-F-026 |
| HF-014 | **YES** | **CONFIRMED** parallel `docs/billing/*` | SUB-F-028 |

`HISTORICAL_FINDINGS_REVALIDATED`: **10/10** applicable rows dispositioned; **7 CONFIRMED** code/governance defects remain open; **2** boundary reviews (HF-008, HF-009) without SUB code change; **1** partial (HF-007).