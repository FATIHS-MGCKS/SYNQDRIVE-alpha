# PDI-P2 — Normative plan bundle seal (candidate)

| Field | Value |
|-------|-------|
| Operation | `PDI_P2_NORMATIVE_BUNDLE_SEAL` |
| Mode | Planning only — **not** Owner Admission pin |
| Branch | `cursor/pdi-p2-master-implementation-plan-b41f` |
| Seal commit | _Recorded at commit time by Coordinator / reviewer_ |
| Bundle authority | [`PDI_NORMATIVE_PLAN_MANIFEST.md`](../plans/PDI_NORMATIVE_PLAN_MANIFEST.md) |

## Digest (recompute after normative edits)

```bash
bash architecture/physical-device-inventory/scripts/compute-normative-plan-bundle-sha256.sh
```

| Field | Value @ working-tree seal reconciliations |
|-------|------------------------------------------|
| `IMMUTABLE_BUNDLE_ARTIFACT_COUNT` | 14 |
| `MASTER_PLAN_FILE_SHA256` | `d1be0e3737dadcba59810905eca0f139b934c1c23de7e119490dd7af201ebd77` |
| `PLAN_BUNDLE_SHA256` | `ebf4b10ab7f91f7eba7999e5df0e5479548c469d160f27d87922e2bd495a6c0c` |

**Self-reference rule:** `PLAN_BUNDLE_SHA256` hashes the 14 listed plan files only — **excludes** this evidence file, [`PDI_NORMATIVE_PLAN_MANIFEST.md`](../plans/PDI_NORMATIVE_PLAN_MANIFEST.md), and [`PDI_PLAN_ADMISSION_RECORD.md`](../plans/PDI_PLAN_ADMISSION_RECORD.md).

Owner Admission sets `ADMITTED_PLAN_COMMIT_SHA` and re-verifies `PLAN_BUNDLE_SHA256` on that exact commit.