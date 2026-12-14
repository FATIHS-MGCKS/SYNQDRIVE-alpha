# CBE-P2 — STI architecture handoff

**From:** STI-P1 @ merge `57dfc081a` (HEAD `b47f8acd`)  
**To:** Future STI-P2 (not admitted) + CBE coordination

## Certified STI inventory

- **28** findings — register v2 frozen on merge.
- **10** shared-interface facets — see `STI_P1_SHARED_INTERFACE_COVERAGE.json`.
- **Priority defects for integration:** STI-F003 (outbox id), STI-F002 (sync redundancy), STI-F004 (discount attach).

## STI-owned implementation surface (future)

- `stripe-client.util.ts` API version policy (F001).
- Webhook dispatcher + `BillingStripeSyncListenerService` (F002/F003).
- Orchestrator coupon attach path (F004).
- SetupIntent / Customer Portal endpoints (F010–011).
- Invoice mirror services (F012–015).
- Master Stripe admin routes + delegate guards (F020/F028).

## Dependencies on SUB / Owner

- Lifecycle command adapter for webhook writes (OD-CBE-P2-005).
- Discount semantics (OD-CBE-P2-003).
- Do **not** implement entitlement SSOT changes inside STI without Owner convergence (F026).

## Evidence debt

- Real Stripe Test Mode (F024/F025).
- P2B.5 run **49328405688** on PR head **`in_progress` / unresolved** at closeout (not falsely certified SUCCESS).

## Finding dispositions

All **28** STI finding IDs: see `CBE_P2_FINDINGS_TRACEABILITY_MATRIX.json` → `futureDispositions` (v2). Ungrouped STI findings (e.g. F006–F009, F016, F018–F019, F022, F027) retain **STI_IMPLEMENTATION_PLANNING** without RCG collapse.

**STI_ARCHITECTURE_HANDOFF_READY:** YES