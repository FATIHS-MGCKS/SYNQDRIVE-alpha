# VAI P2 — Normative plan content digest manifest

**DIGEST_SELF_REFERENCE_EXCLUDED=YES**

This manifest defines the **immutable plan content** hashed at `VAI-OD-PLAN-ADMIT`. It does **not** include mutable attestation artifacts or packages that embed the digest.

## Excluded from digest (mutable / circular / non-normative execution)

| Path | Reason |
|------|--------|
| `p2/P2_INDEPENDENT_MASTER_PLAN_REVIEW.md` | Review record; not execution normative |
| `p2/OWNER_ADMISSION_READINESS_PACKAGE.md` | Admission packaging; would embed `PLAN_CONTENT_SHA256` |
| `p2/PROPOSED_VAI_OD_PLAN_ADMIT.md` | Proposed admission record; mutable until Owner signs |
| `p2/P2_FINAL_OWNER_ADMISSION_INDEPENDENT_REVIEW.md` | Independent review record |
| `p2/README.md` | Index / lifecycle status (not plan semantics) |
| `../evidence/P2_PLAN_*` | Terminal and integrity attestations |
| `p2/scripts/*` | Tooling (manifest is normative; script is helper only) |

## Included paths (relative to `architecture/voice-assistant-platform/p2/`)

Deterministic **lexicographic** order:

1. `API_EVENT_AND_TOOL_CONTRACTS.md`
2. `AUTHORITY_COLLISION_RESOLUTION_PLAN.md`
3. `AUTONOMOUS_EXECUTION_CONTRACT.md`
4. `COMMERCIAL_AND_FINANCIAL_INTEGRATION_PLAN.md`
5. `COMPONENT_IMPLEMENTATION_COVERAGE.md`
6. `CROSS_WORKSTREAM_DEPENDENCY_MATRIX.md`
7. `EVIDENCE_GATE_AND_AUTHORIZATION_MATRIX.md`
8. `FINDINGS_REMEDIATION_PLAN.md`
9. `MASTER_IMPLEMENTATION_PLAN.md`
10. `MCP_AND_TOOL_GATEWAY_PLAN.md`
11. `MIGRATION_AND_ROLLBACK_PLAN.md`
12. `OWNER_DECISION_IMPLEMENTATION_COVERAGE.md`
13. `PHASE_DEPENDENCY_GRAPH.md`
14. `PHASE_EXECUTION_MATRIX.md`
15. `PLAN_NORMATIVE_DIGEST_MANIFEST.md` (this file — **no embedded digest line**)
16. `PROVIDER_INTEGRATION_PLAN.md`
17. `SECURITY_AND_PRIVACY_IMPLEMENTATION_PLAN.md`
18. `TEST_AND_CERTIFICATION_MATRIX.md`
19. `UX_IMPLEMENTATION_PLAN.md`

## Encoding rules

1. Read each file as UTF-8 text.
2. Normalize line endings to **LF** (`dos2unix` semantics).
3. For each file emit one line: `{relative_path}\0{file_bytes}` (NUL separator).
4. Concatenate in manifest order.
5. SHA-256 of concatenation → `PLAN_CONTENT_SHA256`.

Record the digest **only** in admission/integrity evidence under `evidence/` — never inside a hashed file.

## Verification command

```bash
bash architecture/voice-assistant-platform/p2/scripts/compute-plan-content-digest.sh
```

## Admission and amendment

- **Admission:** Owner `VAI-OD-PLAN-ADMIT` pins `PLAN_CONTENT_CANDIDATE_SHA` (git tree) + `PLAN_CONTENT_SHA256` from this procedure.
- **Amendment:** Any change to an included file requires new digest + new Owner amendment decision; phase/subphase IDs remain stable.