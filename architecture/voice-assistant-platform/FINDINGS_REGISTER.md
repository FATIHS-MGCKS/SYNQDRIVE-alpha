# Voice Assistant Platform — P0 findings register

**Operation:** `SYNQDRIVE_VAI_P0_CURRENT_STATE_AND_AUTHORITY_AUDIT`  
**Severity:** P0 = production blocker · P1 = high · P2 = medium · P3 = low  

| Field | Definition |
|-------|------------|
| **Verification** | REPO = repository evidence · HIST = historical audit · TEST = test run · PROD = production read-only |

---

## P0 — Critical

| ID | Category | Description | Actual behavior | Expected / requirement | Evidence | Impact | Coverage | Cross-WS | Remediation dir. | Owner? | Verify |
|----|----------|-------------|-----------------|------------------------|----------|--------|----------|----------|------------------|--------|--------|
| VAI-F-P0-001 | Production readiness | No evidenced productive AI telephony on production | July audit: 0 agents, numbers, correlated conversations; P0 prod DB/provider **UNVERIFIED** | ADR §9 acceptance met | E-P0-07, E-P0-05/06 | Revenue / product | `voice-staging-e2e.matrix` live rows manual | — | Staging canary per runbook | ODC-VAI-002 | HIST+UNVERIFIED |
| VAI-F-P0-002 | Runtime gates | Native EL–Twilio path disabled by default | Flags default false in `.env.example` and orchestration | Conscious rollout | `voice-feature-flags.config.ts`, E-P0-08 | No inbound AI | Flag unit tests | — | Staged enable | ODC-VAI-002 | REPO |
| VAI-F-P0-003 | Webhook ingestion | Production webhook pipeline opt-in | `VOICE_WEBHOOK_INGESTION_ENABLED` prod default off | Enabled when EL configured | `voice-webhook-ingestion.config.ts`, F-004 Jul | Lost post-call data | pipeline spec | Communication | Enable + secrets | — | REPO+HIST |
| VAI-F-P0-004 | Production baseline | Authority Production audit **NOT_STARTED** | `AUDIT_MANIFEST` deferred VPS DB | MODULE_AUTHORITY_STANDARD | `AUDIT_MANIFEST.md` | Status unknown | — | — | Read-only VPS acceptance | — | REPO |

## P1 — High

| ID | Category | Description | Actual behavior | Expected | Evidence | Impact | Coverage | Cross-WS | Remediation | Owner? | Verify |
|----|----------|-------------|-----------------|----------|----------|--------|----------|----------|-------------|--------|--------|
| VAI-F-P1-001 | IAM / commercial | No `addon.voice_agent` guard on tenant voice HTTP APIs | `RequireVoiceAssistantPermission` only | Billing entitlement fail-closed | `voice-assistant.controller.ts:26-45`, F-006 Jul | Unpaid usage | None for entitlement | Billing | Guard at controller | ODC-VAI-003 | REPO |
| VAI-F-P1-002 | MCP | MCP gateway disabled by default | Feature flag off | Enabled per org rollout | `voice-mcp-gateway.controller.ts`, flags | Tools unavailable | security spec | — | Flag + secret | — | REPO |
| VAI-F-P1-003 | Testing | `test:voice:security` failing suite | 3 failures `OrgScopingGuard` voice characterization | All security suites green | E-P0-03 | CI/regression blind spot | org-scoping spec | IAM | Fix mocks / guard | — | TEST |
| VAI-F-P1-004 | CI | No dedicated GitHub workflow for voice bundles | Manual `npm run test:voice:*` | CI gate for voice | `.github/workflows` grep empty | Regressions ship | — | Platform | Add workflow or extend gate | — | REPO |
| VAI-F-P1-005 | Topology | Native inbound requires EL-imported number; SynqDrive still hit → misconfiguration TwiML | Documented misconfiguration message | Twilio webhooks point to EL only in native mode | `voice-call-orchestration.service.ts` | Failed calls | orchestration spec | — | Provisioning guardrails | ODC-VAI-001 | REPO |
| VAI-F-P1-006 | Master UX | Master Voice UI hardcoded German + English title mix | Operator-debug tables | Enterprise admin UX | `VoiceAssistantAdminView.tsx` | Quality / i18n | partial vitest | Master Admin | Redesign P1 | ODC-VAI-004 | REPO |
| VAI-F-P1-007 | Org i18n | `voice.*` keys only **de/en** | 7 locales fall back to English | 9-locale product rule | `voice-assistant.en.ts` / `.de.ts` | Locale debt | i18n:check | i18n | Translate packs | — | REPO |
| VAI-F-P1-008 | Deploy drift | Production VPS HEAD behind `main` | `1f8e091` vs `c6279bac` | Aligned or attested lag | E-P0-05, E-P0-01 | Unknown fixes on prod | — | DSRG | Deploy / attest | — | PROD |

## P2 — Medium

| ID | Category | Description | Evidence | Remediation |
|----|----------|-------------|----------|-------------|
| VAI-F-P2-001 | Duplication | Dual webhook audit: `TwilioWebhookEvent` + `VoiceProviderWebhookEvent` | `twilio-webhook.service.ts`, schema | Consolidate |
| VAI-F-P2-002 | Legacy | `ElevenLabsService` parallel to `ElevenLabsProviderAdapter` | `voice-assistant.service.ts` | Deprecate legacy |
| VAI-F-P2-003 | Legacy | TwiML Say bridge remains default legacy path | `twilio-voice-bridge.service.ts` | Rollback path OK; document |
| VAI-F-P2-004 | Media | No Twilio Media Streams / bidirectional WS in repo | grep absent | ODC-VAI-001 option |
| VAI-F-P2-005 | Frontend state | `VoiceAssistantView` vs `useVoiceAgentSettings` duplicate state | FE audit | Unify hook |
| VAI-F-P2-006 | API contract test drift | Characterization expects removed conversations list route | C13.4 removal | Update test |
| VAI-F-P2-007 | Authority | Flat `architecture/VOICE_AI_*` docs vs `voice-assistant-platform/` partial authority | 20+ flat files | Consolidate navigation in authority |
| VAI-F-P2-008 | Usage | Master usage tab loads billing for slice(0,20) orgs silently drops failures | `VoiceAssistantAdminView.tsx` | Pagination + errors |
| VAI-F-P2-009 | Commercial | Dual enforcement: platform addon vs VoiceSubscription/policy | See `BILLING_AND_ENTITLEMENT_AUDIT.md` | Align commercial gates |
| VAI-F-P2-010 | Security surface | MCP `/mcp/voice` JWT-exempt allowlist | `auth.guard.ts` | Document alternate bearer |
| VAI-F-P2-011 | Security dev | Twilio signature skip when auth token empty (non-prod) | `twilio-webhook.service.ts` | Fail-closed in prod |

## P3 — Low

| ID | Category | Description |
|----|----------|-------------|
| VAI-F-P3-001 | Copy | `timeAgo()` English strings in German Master UI |
| VAI-F-P3-002 | Nav | Voice under collapsed Platform integrations — discoverability |
| VAI-F-P3-003 | Dead keys | `voice.conversations.*` i18n without UI |
| VAI-F-P3-004 | Legacy API | `admin.overview` client paths unused by control plane UI |

---

## Register reconciliation (final seal)

| Artifact | Count | Notes |
|----------|------:|-------|
| **Unique findings** (`VAI-F-*`) | **27** | Severity sum = FINDINGS_TOTAL |
| P0 / P1 / P2 / P3 | 4 / 8 / 11 / 4 | |
| **Authority collisions** (`COL-*`) | **6** | `AUTHORITY_MAP.md` — **not** findings |
| **Owner requirements** (`OR-VAI-CR-*`) | **3** | `decisions/OWNER_REQUIREMENTS.md` — **not** findings |
| **Prior erroneous TOTAL=36** | — | Mistake: 24 findings + 6 collisions + 3 ORs + rounding |

### Root-cause overlaps (findings)

| Primary | Related |
|---------|---------|
| VAI-F-P1-001 | VAI-F-P2-009 |
| VAI-F-P0-003 | VAI-F-P2-001 / COL-03 (dual webhook when ingestion on) |
| VAI-F-P1-003 | Org lifecycle P3 guard vs stale voice characterization mocks |

### Status

| Status | IDs |
|--------|-----|
| **Open** | All `VAI-F-*` |
| **Superseded** | None |
| **Deferred** | Production verification items → `evidence/EVIDENCE_DEFERRAL_REGISTER.md` |