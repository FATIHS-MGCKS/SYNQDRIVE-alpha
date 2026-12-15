# POPS-P2 — Plan content digest specification

**Purpose:** Deterministic `PLAN_CONTENT_SHA256` for admission and certification (M07 / plan identity integrity).

## Admitted executable plan (Owner admission POPS-OD-PLAN-ADMIT)

| Field | Value |
|-------|-------|
| **ADMITTED_PLAN_COMMIT_SHA** | `e2a27746882229eafcb0b7ba767ef6d8d869fac5` (`main` merge of PR #2733) |
| **CERTIFIED_PR_HEAD_SHA** | `75ecf98e252a67dd1ce8f98b52c6c00873e24a1c` |
| **PLAN_CONTENT_SHA256** | `fe4f3b7686db40dd90502e59f4b468f799076d323d08a14c925bf07cda9dc695` |

## Historical candidate (evidence only — not executable)

| Field | Value |
|-------|-------|
| **HISTORICAL_PLAN_CANDIDATE_SHA** | `ff954ed208ea636f9ba27163237c62ba10bbe158` |
| **Reason excluded** | Retention policy at this commit still contained rejected 7-year archive tier; superseded by seal + merge on `main`. |

Superseded intermediate digest `0a08fc79bc8cb9ce1bd2c683336f42e8e5c1837ffa72150e1043dbe385ac8891` — historical only.

## Hash scope

**Include:** every file matching `architecture/platform-admin/pops/p2/*.md`

**Exclude (mutable / self-referential attestation):**

- `48_P2_FINAL_CERTIFICATION_AND_CLOSEOUT.md`
- `51_P2_COMPLETENESS_CORRECTION_REPORT.md`
- `52_P2_PLAN_CONTENT_DIGEST_SPEC.md` (this spec — contains hash output)
- `53_P2_FINAL_BOUNDED_CONSISTENCY_SEAL.md` (mutable seal attestation)
- `54_POPS_OWNER_PLAN_ADMISSION_ATTESTATION.md` (mutable admission attestation)

## Algorithm

1. List included files with `find architecture/platform-admin/pops/p2 -maxdepth 1 -name '*.md'`, apply exclusions, sort by **basename** ascending.
2. Concatenate raw file bytes in that order (no separators).
3. `SHA256` the concatenation → lowercase hex `PLAN_CONTENT_SHA256`.

**Current seal value (reproduce to verify):** `fe4f3b7686db40dd90502e59f4b468f799076d323d08a14c925bf07cda9dc695`

**Reproduce locally:**

```bash
cd architecture/platform-admin/pops/p2
find . -maxdepth 1 -name '*.md' \
  ! -name '48_P2_FINAL_CERTIFICATION_AND_CLOSEOUT.md' \
  ! -name '51_P2_COMPLETENESS_CORRECTION_REPORT.md' \
  ! -name '52_P2_PLAN_CONTENT_DIGEST_SPEC.md' \
  ! -name '53_P2_FINAL_BOUNDED_CONSISTENCY_SEAL.md' \
  ! -name '54_POPS_OWNER_PLAN_ADMISSION_ATTESTATION.md' \
  | sort | xargs cat | sha256sum
```

## Reporting rule

- **Executable plan anchor** = `ADMITTED_PLAN_COMMIT_SHA` on `main` (not historical `ff954ed`).
- Admission attestation files are **outside** digest scope.
- Recomputed digest on admitted plan bytes must match `PLAN_CONTENT_SHA256` above.