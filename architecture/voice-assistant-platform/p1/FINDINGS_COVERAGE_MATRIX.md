# VAI P1 — Findings coverage matrix

**FINDINGS_TOTAL=27** — no unauthorized closures.

| Finding | Proposed resolution | Target component | ODC | Evidence class | Closure criteria (future impl) |
|---------|---------------------|------------------|-----|----------------|------------------------------|
| VAI-F-P0-001 | Staging/PSTN certification + prod read-only baseline | Voice QA + DSRG | ODC-VAI-002 | DEFERRAL-04 | PSTN canary pass |
| VAI-F-P0-002 | Keep flags; define activation runbook | Orchestration | ODC-VAI-002 | EVIDENCE_SUFFICIENT | Flag policy tests |
| VAI-F-P0-003 | Ingestion on in prod only with activation | Webhooks | ODC-VAI-002 | DEFERRAL-01 | Ingestion e2e staging |
| VAI-F-P0-004 | Complete production baseline audit | Authority | — | DEFERRAL-01,02 | PRODUCTION_BASELINE attestation |
| VAI-F-P1-001 | Entitlement guard at HTTP/MCP/webhook | Entitlement layer | ODC-VAI-003 | EVIDENCE_SUFFICIENT | Contract tests addon.voice_agent |
| VAI-F-P1-002 | MCP gated by ODC-VAI-007 | MCP gateway | ODC-VAI-007 | EVIDENCE_SUFFICIENT | Feature flag + security suite |
| VAI-F-P1-003 | Fix org-scoping voice fixtures | IAM tests | — | EVIDENCE_SUFFICIENT | test:voice:security green |
| VAI-F-P1-004 | Dedicated Voice CI workflow proposal | Platform CI | — | EVIDENCE_SUFFICIENT | Workflow runs on voice paths |
| VAI-F-P1-005 | Provisioning guard native vs TwiML | Provisioning | ODC-VAI-001 | DEFERRAL-03 | Misconfiguration tests |
| VAI-F-P1-006 | Master Control Center UX | Master FE | ODC-VAI-004 | DEFERRAL-06 | UX acceptance screenshots |
| VAI-F-P1-007 | 9-locale org `voice.*` packs | i18n | **Product i18n rule** (9 locales); Master scope **ODC-VAI-008** | EVIDENCE_SUFFICIENT | `npm run i18n:check` voice keys |
| VAI-F-P1-008 | Deploy alignment attestation | DSRG | — | DEFERRAL-01 | VPS SHA attestation |
| VAI-F-P2-001 | Unify webhook audit | Persistence | COL-03 | EVIDENCE_SUFFICIENT | Single audit model migration plan |
| VAI-F-P2-002 | Retire ElevenLabsService | Provider | COL-04 | EVIDENCE_SUFFICIENT | Deprecation + tests |
| VAI-F-P2-003 | Document/replace TwiML bridge | Twilio | ODC-VAI-001 | CONDITIONALLY_RECOMMENDABLE | Topology tests |
| VAI-F-P2-004 | Media streams or reject | Provider | ODC-VAI-001 | BLOCKED unless Owner picks D | — |
| VAI-F-P2-005 | Unify FE agent settings hook | Org FE | — | EVIDENCE_SUFFICIENT | Component tests |
| VAI-F-P2-006 | Update API contract tests | Tests | — | EVIDENCE_SUFFICIENT | Characterization green |
| VAI-F-P2-007 | Navigation to voice-assistant-platform authority | Docs | — | EVIDENCE_SUFFICIENT | Registry links |
| VAI-F-P2-008 | Master usage pagination/errors | Master FE | ODC-VAI-004 | EVIDENCE_SUFFICIENT | UI tests |
| VAI-F-P2-009 | Single commercial gate | Billing+Voice | ODC-VAI-003,005 | DEFERRAL-05 | Entitlement integration tests |
| VAI-F-P2-010 | Document MCP bearer model | Security | ODC-VAI-007 | EVIDENCE_SUFFICIENT | Security spec |
| VAI-F-P2-011 | Fail-closed Twilio sig prod | Twilio webhook | — | EVIDENCE_SUFFICIENT | Env matrix test |
| VAI-F-P3-001 | i18n timeAgo Master | Master FE | ODC-VAI-008 | EVIDENCE_SUFFICIENT | Locale snapshots |
| VAI-F-P3-002 | Nav promote Voice Infrastructure | Master nav | ODC-VAI-004 | EVIDENCE_SUFFICIENT | IA review |
| VAI-F-P3-003 | Remove or wire dead i18n keys | i18n | — | EVIDENCE_SUFFICIENT | i18n audit |
| VAI-F-P3-004 | Retire admin.overview client paths | Master API | COL-05 | EVIDENCE_SUFFICIENT | Dead code removal plan |
