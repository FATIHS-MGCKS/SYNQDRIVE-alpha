# SUB-P2 plan content digest specification

**Operation:** `SYNQDRIVE_SUB_P2_RESIDUAL_CLOSEOUT` (R6)

## Boundary

- **Directory:** `architecture/billing-saas/plans/subscription-management/`
- **Include:** all files matching `SUB_P2_*` except:
  - `SUB_P2_PLAN_MANIFEST.md` (lists digest — excluded)
  - `SUB_P2_FINAL_PLAN_CERTIFICATION.md` (lists digest — excluded)
  - `SUB_P2_PLAN_CONTENT_DIGEST_SPEC.md` (**this file — excluded**; documents boundary only)
  - `_*.py` generator scripts
- **Encoding:** UTF-8; CRLF → LF before hash
- **Ordering:** lexicographic basename sort
- **Aggregation:** `SHA256( join with '\n' between whole file bodies )`

## Verification

Recompute with repository script or:

`python3 -c` using same rules; compare to `SUB_P2_PLAN_MANIFEST.md` **Plan content SHA-256** field.

## Reference digest (not part of hashed boundary)

Latest certified digest at generation time: `33b024b5a8a129619b22a60e64cc5e2b1ada4182c4e74e72e6a83dcfab3b5eef`

Generated: 2026-12-15T08:14:06Z
