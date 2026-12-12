# WhatsApp Business — Change Ledger

| Date | Change | Workstream | Notes |
|------|--------|------------|--------|
| 2026-11-19 | WhatsApp booking operational read port | POST-P6-BOUNDARY-PR2 | Removes 4× BookingsService injection |
| 2026-11-20 | Core booking document bundle view port (3 services) | POST-P6-BOUNDARY-PR8 | AI tools, reminders, conversation context off `BookingDocumentBundleService` |
| 2026-12-11 | WBI-P0 current-state & authority audit (documentation-only) | `SYNQDRIVE_WBI_P0_CURRENT_STATE_AND_AUTHORITY_AUDIT` | Full P0 artifact set under `architecture/whatsapp/`; registry remains `AUDIT_IN_PROGRESS`; production **NOT_STARTED**; see `WBI_P0_COMPLETION_EVIDENCE.md` |
| 2026-12-12 | WBI-P0 Owner decision consolidation & terminal certification (documentation-only) | `SYNQDRIVE_WBI_P0_FINAL_OWNER_DECISION_CONSOLIDATION_AND_TERMINAL_CERTIFICATION` | `decisions/WBI_OWNER_DECISION_REGISTER.md` (OD-WBI-001–007 APPROVED); evidence + coverage matrix; capability reconcile CAP-49/50; rebase `main` @ `aa826c2d8`; autonomous merge **NOT AUTHORIZED** |
| 2026-12-12 | WBI-P1 target architecture pack (documentation-only) | `SYNQDRIVE_WBI_P1_TARGET_ARCHITECTURE_AND_AUTHORITY_CONTRACTS` | Full `architecture/whatsapp/p1/` contract set + evidence; WBI-P0-MERGED ledger row; 86-row traceability; PR [#2642](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2642); implementation **NOT AUTHORIZED** |
| 2026-12-12 | WBI-P1-MERGED ledger reconciliation | post-merge admin | Append **WBI-P1-MERGED** row; freeze **WBI-P1-TARGET-ARCHITECTURE** snapshot after Owner merge #2642 @ `341b053c8` |
| 2026-12-12 | WBI-P2 dependency / billing / handoff registers (partial) | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN_AND_TERMINAL_CERTIFICATION` | `architecture/whatsapp/p2/` — CROSS_WORKSTREAM_DEPENDENCY_REGISTER_P2, PRODUCER_CONSUMER_HANDOFF_REGISTER, BILLING_DEPENDENCY_RECONCILIATION, COMMERCIAL_OWNER_DECISION_CANDIDATE_REGISTER, TECHNICAL_PARAMETER_REGISTER_P2; planning only |