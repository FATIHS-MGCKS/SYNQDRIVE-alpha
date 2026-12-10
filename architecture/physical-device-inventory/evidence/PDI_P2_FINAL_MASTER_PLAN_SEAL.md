# PDI-P2 — Normative plan bundle seal (candidate)

| Field | Value |
|-------|-------|
| Operation | `PDI_P2_NORMATIVE_BUNDLE_SEAL` |
| Mode | Planning only — **not** Owner Admission pin |
| Branch | `cursor/pdi-p2-master-implementation-plan-b41f` |
| Seal commit | `aa51c4f43e0c3ddb8cb84c00d4cb108b56575fc8` |
| Bundle authority | [`PDI_NORMATIVE_PLAN_MANIFEST.md`](../plans/PDI_NORMATIVE_PLAN_MANIFEST.md) |

## Digest (recompute after normative edits)

```bash
bash architecture/physical-device-inventory/scripts/compute-normative-plan-bundle-sha256.sh
```

| Field | Value @ `aa51c4f43` |
|-------|-------------------|
| `IMMUTABLE_BUNDLE_ARTIFACT_COUNT` | 14 |
| `MASTER_PLAN_FILE_SHA256` | `d1be0e3737dadcba59810905eca0f139b934c1c23de7e119490dd7af201ebd77` |
| `PLAN_BUNDLE_SHA256` | `9171603406d4e609f24353696ca41f241bd86e3ee87f852b95c8804803d4fcf1` |

**Self-reference rule:** `PLAN_BUNDLE_SHA256` hashes the 14 listed plan files only — **excludes** this evidence file, [`PDI_NORMATIVE_PLAN_MANIFEST.md`](../plans/PDI_NORMATIVE_PLAN_MANIFEST.md), and [`PDI_PLAN_ADMISSION_RECORD.md`](../plans/PDI_PLAN_ADMISSION_RECORD.md).

Owner Admission sets `ADMITTED_PLAN_COMMIT_SHA` and re-verifies `PLAN_BUNDLE_SHA256` on that exact commit.