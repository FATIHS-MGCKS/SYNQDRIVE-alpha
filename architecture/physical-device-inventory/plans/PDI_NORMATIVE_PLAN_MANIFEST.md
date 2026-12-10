# PDI — Normative plan bundle manifest

Defines the **immutable execution contract** file set for Owner Admission pinning. Administrative/mutable artifacts are **excluded**.

## Digest fields (do not conflate)

| Field | Meaning |
|-------|---------|
| `CANDIDATE_PLAN_COMMIT_SHA` | Git commit on plan branch containing the normative bundle (updated each planning push — not admission pin) |
| `MASTER_PLAN_FILE_SHA256` | SHA256 of [`PDI_MASTER_IMPLEMENTATION_PLAN.md`](PDI_MASTER_IMPLEMENTATION_PLAN.md) only |
| `PLAN_BUNDLE_SHA256` | Deterministic digest over **included artifacts** below (algorithm §2) |
| `ADMITTED_PLAN_COMMIT_SHA` | Set only at Owner Admission (`PDI_PLAN_ADMISSION_RECORD.md`) |

**Self-reference:** This manifest lists per-file hashes; the bundle algorithm hashes **included plan files only** — not this manifest, not evidence, not admission record.

## 1. Included normative artifacts (stable sort = UTF-8 path lexicographic)

| # | Relative path (from repo root) |
|---|--------------------------------|
| 1 | `architecture/physical-device-inventory/plans/PDI_ACCEPTANCE_CERTIFICATION_MATRIX.md` |
| 2 | `architecture/physical-device-inventory/plans/PDI_AUTONOMOUS_COORDINATOR_EXECUTION_CONTRACT.md` |
| 3 | `architecture/physical-device-inventory/plans/PDI_CERTIFICATION_LIFECYCLE_DEFINITIONS.md` |
| 4 | `architecture/physical-device-inventory/plans/PDI_CROSS_WORKSTREAM_COORDINATION_PROTOCOL.md` |
| 5 | `architecture/physical-device-inventory/plans/PDI_FINDINGS_IMPLEMENTATION_COVERAGE_MATRIX.md` |
| 6 | `architecture/physical-device-inventory/plans/PDI_IMPLEMENTATION_TASK_INVENTORY.md` |
| 7 | `architecture/physical-device-inventory/plans/PDI_MASTER_IMPLEMENTATION_PLAN.md` |
| 8 | `architecture/physical-device-inventory/plans/PDI_OWNER_DECISION_IMPLEMENTATION_MATRIX.md` |
| 9 | `architecture/physical-device-inventory/plans/PDI_PHASE_DEPENDENCY_GRAPH.md` |
| 10 | `architecture/physical-device-inventory/plans/PDI_PRODUCTION_RELEASE_BOUNDARY_CONTRACT.md` |
| 11 | `architecture/physical-device-inventory/plans/PDI_PROPOSED_AUTONOMOUS_MERGE_MATRIX.md` |
| 12 | `architecture/physical-device-inventory/plans/PDI_PR_WRITE_OWNERSHIP_MATRIX.md` |
| 13 | `architecture/physical-device-inventory/plans/PDI_RESUMABLE_EXECUTION_STATE_SPEC.md` |
| 14 | `architecture/physical-device-inventory/plans/PDI_TECHNICAL_DEPENDENCY_RESOLUTION_PLAN.md` |

**IMMUTABLE_BUNDLE_ARTIFACT_COUNT:** **14** files.

Compute script: [`../scripts/compute-normative-plan-bundle-sha256.sh`](../scripts/compute-normative-plan-bundle-sha256.sh).

## 2. Bundle digest algorithm (`PLAN_BUNDLE_SHA256`)

1. For each path in §1 table (in listed order = lexicographic), compute `file_sha256 = SHA256(raw file bytes)`.
2. Build UTF-8 string `S` by concatenating lines: `{relative_path}\t{file_sha256}\n` for each file.
3. `PLAN_BUNDLE_SHA256 = SHA256(S)` (lowercase hex).

## 3. Explicitly excluded (mutable or non-normative)

| Path | Reason |
|------|--------|
| `architecture/physical-device-inventory/plans/PDI_PLAN_ADMISSION_RECORD.md` | Mutates at Owner Admission |
| `architecture/physical-device-inventory/plans/PDI_NORMATIVE_PLAN_MANIFEST.md` | Lists digests; excluded from bundle input |
| `architecture/physical-device-inventory/evidence/*` | Administrative seal / review evidence |
| Runtime `PDI_EXECUTION_STATE.json` (future) | Mutable execution state |

## 4. Baseline authority references (external to bundle hash)

Merged on `main`: P0 audit #2604, P1 target + security seal #2605, [`decisions/DECISION_REGISTER.md`](../decisions/DECISION_REGISTER.md), P0 findings register, P1 security/parity contracts. Admission pins **this bundle** at a commit **reachable from** post-admission `main`.

## 5. Candidate values (@ seal commit — refresh via script after edits)

Run from repo root:

```bash
bash architecture/physical-device-inventory/scripts/compute-normative-plan-bundle-sha256.sh
```

Seal operation records output in [`../evidence/PDI_P2_FINAL_MASTER_PLAN_SEAL.md`](../evidence/PDI_P2_FINAL_MASTER_PLAN_SEAL.md).