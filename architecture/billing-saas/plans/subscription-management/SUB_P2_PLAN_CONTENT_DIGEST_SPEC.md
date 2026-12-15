# SUB-P2 plan content digest specification

**Operation:** `SYNQDRIVE_SUB_P2_TARGETED_MASTER_PLAN_CLOSEOUT`

## Boundary

- **Directory:** `architecture/billing-saas/plans/subscription-management/`
- **Include:** all files matching `SUB_P2_*` except:
  - `SUB_P2_PLAN_MANIFEST.md` (contains digest — excluded to avoid self-reference)
  - `SUB_P2_FINAL_PLAN_CERTIFICATION.md` (contains digest — excluded)
  - `_*` generator scripts (excluded from certification boundary)
- **Encoding:** UTF-8
- **Line endings:** normalize CRLF → LF before hash
- **Ordering:** lexicographic sort by basename
- **Aggregation:** `SHA256( file1_normalized + "\n" + file2_normalized + ... )`

## Current digest

`3f5988561d0bcff15c9857a633e0f121a829613a47db9baac9e153a3696cbbc7`

Generated: 2026-12-15T08:00:10Z
