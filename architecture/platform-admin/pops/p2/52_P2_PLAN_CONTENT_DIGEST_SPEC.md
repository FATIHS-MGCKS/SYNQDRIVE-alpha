# POPS-P2 — Plan content digest specification

**Purpose:** Deterministic `PLAN_CONTENT_SHA256` for admission and certification (M07 / plan identity integrity).

## PLAN_CONTENT_CANDIDATE_SHA

| Field | Value |
|-------|-------|
| **Commit** | `ff954ed208ea636f9ba27163237c62ba10bbe158` |
| **Meaning** | Immutable substantive plan body after M01–M07 completeness correction (`docs(pops): M01-M07 P2 plan completeness correction`). Later attestation-only commits must **not** replace this candidate pointer. |

Verify: `git cat-file -t ff954ed208ea636f9ba27163237c62ba10bbe158` → `commit`.

## Hash scope

**Include:** every file matching `architecture/platform-admin/pops/p2/*.md`

**Exclude (mutable / self-referential attestation):**

- `48_P2_FINAL_CERTIFICATION_AND_CLOSEOUT.md`
- `51_P2_COMPLETENESS_CORRECTION_REPORT.md`
- `52_P2_PLAN_CONTENT_DIGEST_SPEC.md` (this spec — contains hash output)
- `53_P2_FINAL_BOUNDED_CONSISTENCY_SEAL.md` (mutable seal attestation)

## Algorithm

1. List included files with `find architecture/platform-admin/pops/p2 -maxdepth 1 -name '*.md'`, apply exclusions, sort by **basename** ascending.
2. Concatenate raw file bytes in that order (no separators).
3. `SHA256` the concatenation → lowercase hex `PLAN_CONTENT_SHA256`.

**Current seal value (reproduce to verify):** `0a08fc79bc8cb9ce1bd2c683336f42e8e5c1837ffa72150e1043dbe385ac8891`

**Reproduce locally:**

```bash
cd architecture/platform-admin/pops/p2
find . -maxdepth 1 -name '*.md' \
  ! -name '48_P2_FINAL_CERTIFICATION_AND_CLOSEOUT.md' \
  ! -name '51_P2_COMPLETENESS_CORRECTION_REPORT.md' \
  ! -name '52_P2_PLAN_CONTENT_DIGEST_SPEC.md' \
  ! -name '53_P2_FINAL_BOUNDED_CONSISTENCY_SEAL.md' \
  | sort | xargs cat | sha256sum
```

## Reporting rule

- `FINAL_REMOTE_HEAD_SHA` = current GitHub PR HEAD (may include docs-only attestation commits).
- `PLAN_CONTENT_CANDIDATE_SHA` = fixed substantive anchor above.
- Do **not** set `PLAN_CONTENT_CANDIDATE_SHA` to attestation-only SHAs (avoids self-referential loops).