# VAI P1 — Target architecture (draft)

**Operation:** `SYNQDRIVE_VAI_P1_TARGET_ARCHITECTURE_AND_OWNER_DECISION_PREPARATION`  
**Status:** Draft for Owner review — **not** final architecture admission; **no** implementation.

## P1 scope boundary (binding for this PR)

| Allowed | Forbidden |
|---------|-----------|
| Architecture documentation under `voice-assistant-platform/p1/` | Backend, frontend, tests, CI workflow, DB changes |
| Owner Decision **candidates** (recommendations **ungenehmigt**) | Owner approval of ODC-VAI/COM, merge, deploy, P2 implementation |
| Read-only repository + P0 evidence | Production, provider-live, Stripe, billable PSTN |

`IMPLEMENTATION_SEQUENCING_PROPOSAL.md` is **hypothetical P2 input only** — **NOT AUTHORIZED**.

## Index

| Document | Purpose |
|----------|---------|
| [TARGET_ARCHITECTURE_REPORT.md](TARGET_ARCHITECTURE_REPORT.md) | Executive target summary |
| [TARGET_AUTHORITY_MAP.md](TARGET_AUTHORITY_MAP.md) | Canonical authorities |
| [COMPONENT_DISPOSITION_MATRIX.md](COMPONENT_DISPOSITION_MATRIX.md) | 100 components |
| [PROVIDER_TOPOLOGY_COMPARISON.md](PROVIDER_TOPOLOGY_COMPARISON.md) | Twilio–EL options |
| [TELEPHONY_AND_CONVERSATION_LIFECYCLE.md](TELEPHONY_AND_CONVERSATION_LIFECYCLE.md) | Lifecycles |
| [MASTER_ADMIN_VOICE_CONTROL_CENTER.md](MASTER_ADMIN_VOICE_CONTROL_CENTER.md) | Master UX target |
| [ORGANIZATION_VOICE_CENTER.md](ORGANIZATION_VOICE_CENTER.md) | Org UX target |
| [COMMERCIAL_TARGET_ARCHITECTURE.md](COMMERCIAL_TARGET_ARCHITECTURE.md) | Commercial models |
| [ENTITLEMENT_AND_SECURITY_TARGET.md](ENTITLEMENT_AND_SECURITY_TARGET.md) | Entitlement + security |
| [TOOL_GATEWAY_ARCHITECTURE.md](TOOL_GATEWAY_ARCHITECTURE.md) | MCP / tools |
| [COMPLIANCE_TARGET_ARCHITECTURE.md](COMPLIANCE_TARGET_ARCHITECTURE.md) | Privacy/compliance proposals |
| [RUNTIME_OPERATIONS_TARGET.md](RUNTIME_OPERATIONS_TARGET.md) | Ops/runtime |
| [AUTHORITY_COLLISION_RESOLUTIONS.md](AUTHORITY_COLLISION_RESOLUTIONS.md) | COL-01..06 |
| [FINDINGS_COVERAGE_MATRIX.md](FINDINGS_COVERAGE_MATRIX.md) | 27 findings |
| [CERTIFICATION_TARGET_MATRIX.md](CERTIFICATION_TARGET_MATRIX.md) | Certification + CI gate |
| [EVIDENCE_GATE_MATRIX.md](EVIDENCE_GATE_MATRIX.md) | Deferrals + RO requests |
| [CROSS_WORKSTREAM_DEPENDENCIES.md](CROSS_WORKSTREAM_DEPENDENCIES.md) | Dependencies |
| [IMPLEMENTATION_SEQUENCING_PROPOSAL.md](IMPLEMENTATION_SEQUENCING_PROPOSAL.md) | Non-binding P2 phases |
| [OWNER_DECISION_PACKAGE.md](OWNER_DECISION_PACKAGE.md) | 21 ODC packages |
| [P1_DRAFT_EVIDENCE.md](P1_DRAFT_EVIDENCE.md) | CI / seal pointers |