# Voice Assistant Platform — P0 evidence index

| ID | Date (UTC) | Class | Description | Location |
|----|------------|-------|-------------|----------|
| E-P0-01 | 2025-12-11 | Repository | `main` HEAD SHA | `c6279bac7fc176be8dc52b1ce1fd79302632218c` |
| E-P0-02 | 2025-12-11 | Repository | Branch | `cursor/vai-p0-current-state-audit-2e4d` |
| E-P0-03 | 2025-12-11 | Test | `npm run test:voice:security` — 11/12 suites pass, 3 failures | `backend/shared/auth/org-scoping.voice.characterization.spec.ts` |
| E-P0-04 | 2025-12-11 | Production (read-only) | Public health `200` | `https://app.synqdrive.eu/api/v1/health` |
| E-P0-05 | 2025-12-11 | Production (read-only) | VPS `current` git HEAD | `1f8e09136a367354eb57c309d3b20152e50e30f5` (behind E-P0-01) |
| E-P0-06 | 2025-12-11 | Production (read-only) | Voice env key presence on VPS | **UNVERIFIED** — `.env` permission denied for `synqdrive-admin` |
| E-P0-07 | 2026-07-18 | Historical | Post-deployment acceptance audit NO-GO | `architecture/VOICE_AI_POST_DEPLOYMENT_ACCEPTANCE_AUDIT_2026-07-18.md` |
| E-P0-08 | 2026-07-17 | Historical | Production architecture ADR | `architecture/VOICE_AI_PRODUCTION_ARCHITECTURE_ADR_2026-07-17.md` |
| E-P0-09 | 2026-07-17 | Historical | Runtime baseline | `architecture/VOICE_AI_RUNTIME_BASELINE_2026-07-17.md` |
| E-P0-10 | 2025-12-11 | Coordinator | Cursor Projects Coordinator governance | `architecture/CURSOR_PROJECTS_COORDINATOR.md` @ ACTIVE (`377412a4`) |
| E-P0-11 | 2025-12-11 | CI | P2B.5 gate + exact-head SHA on PR #2622 @ `0e245f834` | GitHub Actions run `48827828967` — **success** |
| E-P0-12 | 2025-12-11 | CI | P2B.5 + Release isolation + CI gate on PR #2622 @ `6345449b9` (pre–`aca1c0e71` reconcile) | GitHub Actions run `48849467356` — **success** |
| E-P0-13 | 2025-12-11 | CI | P2B.5 + Release isolation + CI gate on PR #2622 @ `5a575d554` (seal HEAD) | GitHub Actions run `48884428358` — **success** |
| E-P0-14 | 2026-12-12 | Owner | `VAI-OD-P0-DEFERRAL-01` approved — controlled evidence deferral | [`VAI_P0_OWNER_ADMISSION_2026-12-12.md`](VAI_P0_OWNER_ADMISSION_2026-12-12.md) |
| E-P1-01 | 2026-12-12 | Repository | P1 target architecture draft branch | `cursor/vai-p1-target-architecture-2e4d` — [`../p1/P1_DRAFT_EVIDENCE.md`](../p1/P1_DRAFT_EVIDENCE.md) |
| E-P1-02 | 2026-12-12 | Review | Independent P1 architecture review (draft pass) | [`../p1/P1_INDEPENDENT_ARCHITECTURE_REVIEW.md`](../p1/P1_INDEPENDENT_ARCHITECTURE_REVIEW.md) |
| E-P1-03 | 2026-12-12 | Owner | **21/21** P1 Owner decision consolidation | [`P1_OWNER_DECISION_CONSOLIDATION.md`](P1_OWNER_DECISION_CONSOLIDATION.md) |
| E-P1-04 | 2026-12-12 | Certification | P1 terminal certification record | [`P1_TERMINAL_CERTIFICATION_2026-12-12.md`](P1_TERMINAL_CERTIFICATION_2026-12-12.md) |
| E-P1-05 | 2026-12-12 | Merge | PR #2640 merged on `main` | merge `d27fa155464237b720394e6dfe0a5a7bb3ca934b`; cert CI HEAD `2fe392112` run `48981957208` |
| E-P1-06 | 2026-12-12 | Closeout | P1 post-merge administrative closeout | [`P1_POST_MERGE_ADMINISTRATIVE_CLOSEOUT_2026-12-12.md`](P1_POST_MERGE_ADMINISTRATIVE_CLOSEOUT_2026-12-12.md) |
| E-P1-07 | 2026-12-12 | Governance | Evidence gate reconciliation A–F | [`../p1/EVIDENCE_GATE_RECONCILIATION.md`](../p1/EVIDENCE_GATE_RECONCILIATION.md) |
| E-P1-08 | 2026-12-12 | Authorization | RO-VAI-01..05 read-only package (prepared, not executed) | [`READ_ONLY_AUTHORIZATION_PACKAGE_RO-VAI.md`](READ_ONLY_AUTHORIZATION_PACKAGE_RO-VAI.md) |
| E-P1-09 | 2026-12-12 | Review | Post-merge independent architecture review PASS | [`../p1/P1_POST_MERGE_INDEPENDENT_ARCHITECTURE_REVIEW.md`](../p1/P1_POST_MERGE_INDEPENDENT_ARCHITECTURE_REVIEW.md) |
| E-P2-01 | 2026-12-12 | Plan | VAI Master Implementation Plan draft | [`../p2/MASTER_IMPLEMENTATION_PLAN.md`](../p2/MASTER_IMPLEMENTATION_PLAN.md) |
| E-P2-02 | 2026-12-12 | Certification | P2 plan preparation terminal | [`P2_PLAN_PREPARATION_TERMINAL_CERTIFICATION_2026-12-12.md`](P2_PLAN_PREPARATION_TERMINAL_CERTIFICATION_2026-12-12.md) |
| E-P2-03 | 2026-12-13 | Integrity seal | P2 plan integrity reconciliation + digest | [`P2_PLAN_INTEGRITY_FINAL_SEAL_2026-12-13.md`](P2_PLAN_INTEGRITY_FINAL_SEAL_2026-12-13.md) |
| E-P2-04 | 2026-12-13 | Admission prep | Final Owner admission gate consistency + new digest | [`VAI_FINAL_OWNER_ADMISSION_PREP_2026-12-13.md`](VAI_FINAL_OWNER_ADMISSION_PREP_2026-12-13.md) |
| E-P2-05 | 2026-12-13 | Owner | `VAI-OD-PLAN-ADMIT` recorded (pending merge) | [`VAI_OD_PLAN_ADMIT_2026-12-13.md`](VAI_OD_PLAN_ADMIT_2026-12-13.md) |
| E-P2-06 | 2026-12-13 | Review | Owner plan admission integrity independent review PASS | [`P2_OWNER_PLAN_ADMISSION_INTEGRITY_INDEPENDENT_REVIEW_2026-12-13.md`](P2_OWNER_PLAN_ADMISSION_INTEGRITY_INDEPENDENT_REVIEW_2026-12-13.md) |

**Redaction:** No secrets, transcripts, or full provider SIDs in P0 artifacts.