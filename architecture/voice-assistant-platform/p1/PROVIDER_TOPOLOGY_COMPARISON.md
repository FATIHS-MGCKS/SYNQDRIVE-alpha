# VAI P1 — Provider topology comparison

**Verification date:** 2026-12-12 (repository + public docs planning review).  
**Installed:** `twilio@^6.0.2` (`IMPLEMENTATION_INVENTORY.md`). ElevenLabs: HTTP `https://api.elevenlabs.io/v1` (no official Node SDK in repo).

**References (planning):**
- Twilio Voice / TwiML / webhooks: https://www.twilio.com/docs/voice
- ElevenLabs Agents / Twilio integration: https://elevenlabs.io/docs/agents-platform/overview

## Alternatives evaluated

| ID | Topology | Call-routing owner | Org isolation | Reuse in repo | Migration | Cost / ops | Testability | Evidence status |
|----|----------|-------------------|---------------|---------------|-----------|------------|-------------|-----------------|
| **A** | SynqDrive **legacy TwiML bridge** | SynqDrive webhooks → TwiML Say / bridge | Strong (tenant webhook URLs) | **High** (`twilio-voice-bridge`) | Low | Extra hop; full control | Staging matrix | **REPO** |
| **B** | **Native EL–Twilio import** | ElevenLabs owns inbound on imported number | Medium (EL account linkage) | **Partial** (flags default **off**, VAI-F-P0-002) | Medium | EL pricing + Twilio number | EL simulation + staging | **REPO**; live inventory **DEFERRAL-03** |
| **C** | SynqDrive routing + **EL Call Registration** (outbound/orchestrated) | SynqDrive orchestration service | Strong | **Partial** (`voice-call-orchestration`) | Medium–high | Dev complexity | Unit + matrix | **REPO** |
| **D** | **Media Streams** custom WS | SynqDrive media workers | Strong but new infra | **MISSING-01** | High | Infra + latency | Hard | **NOT IMPLEMENTED** |
| **E** | SIP trunking | Customer/SynqDrive SBC | Varies | **MISSING-04** | High | Carrier deps | Hard | **NOT IMPLEMENTED** |
| **F** | **Hybrid migration** (A default + B per org flag) | Split by org `VoicePstnProvider` | Strong with policy | **Matches current code paths** | Staged | Operational clarity needed | Staged canary | **CONDITIONAL** |

## Findings / collisions addressed

| Item | Assessment |
|------|------------|
| **VAI-F-P0-002** | Flags **intentional safety gates** for production — not obsolete; require ODC-VAI-002 activation policy |
| **VAI-F-P0-003** | Webhook ingestion opt-in — topology B requires ingestion **on**; gate with activation |
| **VAI-F-P1-005** | Native mode must **block or redirect** SynqDrive TwiML when number is EL-imported — provisioning guard |
| **COL-03** | Dual webhook audit tables persist regardless of topology until consolidation |
| **COL-04** | Target: **ProviderAdapter SSOT**; retire `ElevenLabsService` |

## Owner decision (ODC-VAI-001 — APPROVED_CONDITIONAL **F+**)

**Approved direction:** Controlled hybrid with **ElevenLabs-native Twilio integration as preferred long-term target** when evidence supports it.

| Requirement | Target contract |
|-------------|-----------------|
| Legacy path | Retain during controlled transition |
| One authority per number | Routing registry; prohibit dual processing |
| No unsafe fallback | Fail closed — no automatic uncertified paths |
| Migration / rollback | Explicit per-number activation and rollback (see `EVIDENCE_GATE_MATRIX` S6) |
| SYNQDRIVE authorities | Entitlement, conversation, audit, billing unchanged across paths |
| Retirement | Document evidence-based criteria to retire legacy path |

**Not approved:** unconditional binding activation of EL-native on all numbers. **DEFERRAL-03** and **DEFERRAL-04** remain **OPEN_DEFERRED**. Staging sequence S0–S7 is non-circular.

**Defer D/E** unless future Owner decision after feasibility study.