# CBE-P2 — SUB architecture handoff

**From:** SUB-P1 @ merge `af1e75195` (HEAD `4b65b90b`)  
**To:** Future SUB-P2 (not admitted) + CBE coordination

## Certified SUB inventory

- **30** findings — `SUB_P1_FINDINGS_REGISTER.md`.
- **4× P0** — command/auth/lifecycle class; address before production billing changes.
- Cross handoff: `SUB_P1_STI_CROSS_WORKSTREAM_HANDOFF.md`.

## SUB-owned implementation surface (future)

- `SubscriptionLifecycleService` and command preconditions (F-001–008, F-006).
- Tenant Master billing UX (`BillingTab`, cancel/discount flows) (F-009–012, F-016–019).
- Entitlement alignment policy implementation post Owner OD-001/002 (F-013–014).
- Invoice/payment error presentation (F-021–022).

## Dependencies on STI / Owner

- Stripe sync correctness (RCG-001) before trusting cancel/discount UI.
- Payment method APIs (RCG-004).
- Joint acceptance JA matrix.

## Evidence debt

- Mandatory E2E scenarios (F-030) — Test Mode not run in CBE-P2.

## Finding dispositions

All **30** SUB finding IDs: see `CBE_P2_FINDINGS_TRACEABILITY_MATRIX.json` → `futureDispositions` (v2). Ungrouped SUB findings (e.g. F-010, F-011, F-015, F-020, F-025, F-027–F-029) remain on **SUB_IMPLEMENTATION_PLANNING** and/or authority dependencies.

**SUB_ARCHITECTURE_HANDOFF_READY:** YES