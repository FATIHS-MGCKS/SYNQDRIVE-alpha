# WhatsApp Business Infrastructure (WBI) — Architecture Authority

| Field | Value |
|-------|-------|
| **Logical domain** | **Core** platform (owner domain 2026-11-19) |
| **Registry coverage status** | `AUDIT_IN_PROGRESS` |
| **Authority-native status** | Bootstrap V0.1 → **WBI-P0** merged → **WBI-P1 target architecture** (2026-12-12) |
| **Production baseline** | **NOT_STARTED** |
| **Canonical path** | `architecture/whatsapp/` (do **not** create a parallel WhatsApp authority) |

## Owner binding (WBI)

- WhatsApp, Email, Telephony, and in-app communication must remain **operational without** the future Mistral AI Intelligence Center.
- WBI owns **WhatsApp-specific** Meta integration, tenant configuration, webhooks, native persistence, and rule-based automation policy — **not** a second AI intelligence, billing, identity, or voice processing authority.
- Future AI-assisted WhatsApp is a **separate workstream** consuming **approved** communication interfaces.

## Mandatory entry documents

1. [`AUDIT_MANIFEST.md`](AUDIT_MANIFEST.md)
2. [`CURRENT_STATE.md`](CURRENT_STATE.md)
3. [`AGENT_CONTRACT.md`](AGENT_CONTRACT.md)
4. [`WBI_P0_FINDINGS_REGISTER.md`](WBI_P0_FINDINGS_REGISTER.md)
5. [`WBI_CAPABILITY_COVERAGE_MATRIX.md`](WBI_CAPABILITY_COVERAGE_MATRIX.md)
6. [`WBI_META_OFFICIAL_CAPABILITY_RESEARCH.md`](WBI_META_OFFICIAL_CAPABILITY_RESEARCH.md)
7. [`WBI_AUTHORITY_BOUNDARY_MATRIX.md`](WBI_AUTHORITY_BOUNDARY_MATRIX.md)
8. [`WBI_CROSS_WORKSTREAM_DEPENDENCY_MATRIX.md`](WBI_CROSS_WORKSTREAM_DEPENDENCY_MATRIX.md)
9. [`research/WBI_EXISTING_AI_DECOUPLING_ANALYSIS.md`](research/WBI_EXISTING_AI_DECOUPLING_ANALYSIS.md)
10. [`WBI_SECURITY_COMPLIANCE_GAP_ANALYSIS.md`](WBI_SECURITY_COMPLIANCE_GAP_ANALYSIS.md)
11. [`decisions/WBI_OWNER_DECISION_REGISTER.md`](decisions/WBI_OWNER_DECISION_REGISTER.md) — **binding** (7/7 APPROVED)
12. [`WBI_OWNER_DECISION_CANDIDATES.md`](WBI_OWNER_DECISION_CANDIDATES.md) — historical candidates
13. [`evidence/WBI_P0_OWNER_APPROVAL_EVIDENCE.md`](evidence/WBI_P0_OWNER_APPROVAL_EVIDENCE.md)
14. [`WBI_P0_COMPLETION_EVIDENCE.md`](WBI_P0_COMPLETION_EVIDENCE.md)
15. [`research/CHANGE_LEDGER.md`](research/CHANGE_LEDGER.md)
16. [`p1/TARGET_ARCHITECTURE.md`](p1/TARGET_ARCHITECTURE.md) — **P1 target** (implementation **not** authorized)
17. [`evidence/WBI_P1_PREDECESSOR_ADMISSION.md`](evidence/WBI_P1_PREDECESSOR_ADMISSION.md)
18. [`evidence/WBI_P1_COMPLETION_EVIDENCE.md`](evidence/WBI_P1_COMPLETION_EVIDENCE.md)
19. [`MASTER_IMPLEMENTATION_PLAN.md`](MASTER_IMPLEMENTATION_PLAN.md) — **P2** hub (implementation **not** authorized)
20. [`p2/IMPLEMENTATION_PHASE_REGISTER.md`](p2/IMPLEMENTATION_PHASE_REGISTER.md) — WBI-P3…P13 + RELEASE
21. [`p2/PHASE_DEPENDENCY_DAG.md`](p2/PHASE_DEPENDENCY_DAG.md)
22. [`p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md`](p2/PER_PHASE_ACCEPTANCE_CONTRACTS.md)
23. [`p2/AUTONOMOUS_EXECUTION_SCOPE_MATRIX.md`](p2/AUTONOMOUS_EXECUTION_SCOPE_MATRIX.md)
24. [`evidence/WBI_P2_COMPLETION_EVIDENCE.md`](evidence/WBI_P2_COMPLETION_EVIDENCE.md)
25. [`p2/REQUIREMENTS_TRACEABILITY_MATRIX.md`](p2/REQUIREMENTS_TRACEABILITY_MATRIX.md) — RTM (**98** rows: ODs, findings, CAPs, TGT-051–055)
26. [`p2/FINDINGS_CLOSURE_PLAN.md`](p2/FINDINGS_CLOSURE_PLAN.md)
27. [`p2/CAPABILITY_COVERAGE_PLAN.md`](p2/CAPABILITY_COVERAGE_PLAN.md)
28. [`p2/AI_COUPLING_MIGRATION_PLAN.md`](p2/AI_COUPLING_MIGRATION_PLAN.md) — **AI-02 non-blocking**
29. [`p2/PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md`](p2/PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md) — P2 plan admission **PROPOSED / NOT ACTIVE**
30. [`p2/DATA_MIGRATION_AND_CUTOVER_PLAN.md`](p2/DATA_MIGRATION_AND_CUTOVER_PLAN.md)
31. [`p2/VERIFICATION_AND_REGRESSION_MATRIX.md`](p2/VERIFICATION_AND_REGRESSION_MATRIX.md)
32. [`p2/SECURITY_AND_COMPLIANCE_GATE_REGISTER.md`](p2/SECURITY_AND_COMPLIANCE_GATE_REGISTER.md)
33. [`p2/META_EXTERNAL_READINESS_REGISTER.md`](p2/META_EXTERNAL_READINESS_REGISTER.md)
34. [`p2/CONTROLLED_RELEASE_PLAN.md`](p2/CONTROLLED_RELEASE_PLAN.md)

## Implementation anchors (code)

| Layer | Path |
|-------|------|
| WhatsApp module | `backend/src/modules/whatsapp/` |
| Communication Center adapters | `backend/src/modules/communication/adapters/whatsapp/` |
| Org admin UI (embedded in CC) | `frontend/src/rental/components/whatsapp/` |
| Operational inbox | `frontend/src/rental/components/communication-center/` |

## Related authorities (read-only for WBI)

- **Communication Center** — `architecture/communication/` (canonical inbox / reply)
- **Voice Assistant Platform (VAI)** — `architecture/voice-assistant-platform/` (telephony; not WhatsApp messaging)
- **AI Platform** — `architecture/ai-platform/` (fleet/internal AI; not WBI Mistral scope)
- **EMI** — `architecture/outbound-email/` (email channel only)
- **Billing / Pricebook** — `architecture/billing-saas/` (`addon.whatsapp` catalog)