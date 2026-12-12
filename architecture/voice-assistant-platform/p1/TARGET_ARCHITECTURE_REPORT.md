# VAI P1 — Target architecture report (brownfield)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_VAI_P1_OWNER_DECISION_CONSOLIDATION_AND_FINAL_CERTIFICATION` (successor to P1 draft prep) |
| **Predecessor** | PR #2622 @ merge `27562507d83dc9ba788075f369e1186dfae6a725` |
| **Owner decisions** | **21/21** consolidated 2026-12-12 — see [`OWNER_DECISION_COVERAGE_MATRIX.md`](OWNER_DECISION_COVERAGE_MATRIX.md) |
| **P0 deferral** | `VAI-OD-P0-DEFERRAL-01` — six areas **OPEN_DEFERRED** (no waiver) |
| **Production readiness** | **NO-GO** (unchanged) |
| **P1 target architecture direction** | **OWNER-APPROVED** (documentation baseline) |
| **P1 binding topology activation** | **CONDITIONAL** — ODC-VAI-001 F+; DEFERRAL-03/04 + staged sequence |
| **Implementation / P2** | **NOT AUTHORIZED** |

## Executive summary (English)

SynqDrive already implements a **broad Core voice stack** (NestJS modules, Prisma control plane, Twilio + ElevenLabs HTTP adapters, MCP gateway, protection/billing, Master Admin control plane, org Voice embedded in Communication Center). P1 defines how to **consolidate authorities**, **harden entitlements and security**, **professionalize Master Admin and org UX**, **integrate commercial lifecycle** with canonical Billing/Pricebook, and **certify** before controlled production activation.

**Owner-approved topology (conditional):** **F+ Controlled Hybrid** — retain legacy TwiML path during transition; **certify and prefer ElevenLabs-native Twilio integration** as long-term direction when supported by evidence; **exactly one routing authority per number**; no dual processing or unsafe fallback (`ODC-VAI-001`). Binding per-number activation awaits [`EVIDENCE_GATE_MATRIX.md`](EVIDENCE_GATE_MATRIX.md) stages S1–S7.

**Owner-approved activation model:** **Automated self-service** (ODC-VAI-002 **E**) — initial regular add-on **EUR 0.00**; organizations book and receive entitlement automatically after canonical Billing booking; **no** routine per-organization Master Admin activation; global/org kill switches and certification gates unchanged.

## Target principles (binding vs proposed)

| Principle | Class |
|-----------|--------|
| Single canonical authority per business concern | **Target** |
| Provider adapters behind ports; no direct provider SDK in domain services | **Target** (partially **existing** ADR-0B) |
| Org-scoped configuration and execution | **Existing** + **harden** |
| Default-deny authorization + server-side `addon.voice_agent` | **Target** (remediates VAI-F-P1-001) |
| Idempotent provisioning + webhook processing | **Target** |
| Centralized commercial truth in Billing/Pricebook | **Target** (OR-VAI-CR-01..03) |
| Evidence-based production activation | **Existing** July NO-GO + P0 gates |
| No parallel billing or conversation authorities | **Target** |

## Document map

| Topic | Path |
|-------|------|
| Component disposition (100) | [`COMPONENT_DISPOSITION_MATRIX.md`](COMPONENT_DISPOSITION_MATRIX.md) |
| Provider topology | [`PROVIDER_TOPOLOGY_COMPARISON.md`](PROVIDER_TOPOLOGY_COMPARISON.md) |
| Lifecycles | [`TELEPHONY_AND_CONVERSATION_LIFECYCLE.md`](TELEPHONY_AND_CONVERSATION_LIFECYCLE.md) |
| Target authorities | [`TARGET_AUTHORITY_MAP.md`](TARGET_AUTHORITY_MAP.md) |
| Master Admin UX | [`MASTER_ADMIN_VOICE_CONTROL_CENTER.md`](MASTER_ADMIN_VOICE_CONTROL_CENTER.md) |
| Org Voice Center | [`ORGANIZATION_VOICE_CENTER.md`](ORGANIZATION_VOICE_CENTER.md) |
| Commercial | [`COMMERCIAL_TARGET_ARCHITECTURE.md`](COMMERCIAL_TARGET_ARCHITECTURE.md) |
| Entitlement / security | [`ENTITLEMENT_AND_SECURITY_TARGET.md`](ENTITLEMENT_AND_SECURITY_TARGET.md) |
| Tool gateway / MCP | [`TOOL_GATEWAY_ARCHITECTURE.md`](TOOL_GATEWAY_ARCHITECTURE.md) |
| Runtime / ops | [`RUNTIME_OPERATIONS_TARGET.md`](RUNTIME_OPERATIONS_TARGET.md) |
| Compliance | [`COMPLIANCE_TARGET_ARCHITECTURE.md`](COMPLIANCE_TARGET_ARCHITECTURE.md) |
| Findings coverage | [`FINDINGS_COVERAGE_MATRIX.md`](FINDINGS_COVERAGE_MATRIX.md) |
| Certification | [`CERTIFICATION_TARGET_MATRIX.md`](CERTIFICATION_TARGET_MATRIX.md) |
| Authority collisions | [`AUTHORITY_COLLISION_RESOLUTIONS.md`](AUTHORITY_COLLISION_RESOLUTIONS.md) |
| Evidence gates | [`EVIDENCE_GATE_MATRIX.md`](EVIDENCE_GATE_MATRIX.md) |
| Sequencing (non-binding) | [`IMPLEMENTATION_SEQUENCING_PROPOSAL.md`](IMPLEMENTATION_SEQUENCING_PROPOSAL.md) |
| Owner decisions (DE) | [`OWNER_DECISION_PACKAGE.md`](OWNER_DECISION_PACKAGE.md) |

## Recommended target architecture summary

1. **Platform layer:** Master Admin **Voice Infrastructure Control Center** (new UX architecture) for provider health, provisioning, telephony inventory, templates, org status, commercial controls (via Pricebook UI), diagnostics — no raw secrets.
2. **Telephony layer:** SynqDrive-owned webhook ingress + signature verification + audit; optional EL-native routing per org after ODC-VAI-001; provisioning jobs with idempotency keys.
3. **Conversation layer:** `VoiceConversation` canonical for voice runtime; Communication Center thread as **read-optimized projection** (COL-01 proposal).
4. **Commercial layer:** Pricebook + platform entitlement resolver + `voice-billing` usage ledger as **reconciliation** not separate SKU truth (COL-02 proposal).
5. **Execution layer:** Unified entitlement gate on HTTP, webhooks (admission), MCP, outbound API; trial allowances with provider spend caps (OR-VAI-CR-02).
6. **Certification layer:** Dedicated Voice CI workflow + staging matrix + PSTN canary gate before production (DEFERRAL-04).