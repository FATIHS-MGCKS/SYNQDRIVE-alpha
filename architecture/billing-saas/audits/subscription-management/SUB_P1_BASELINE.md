# SUB P1 — Audit baseline

| Field | Value |
|-------|-------|
| `LATEST_MAIN_SHA` | `e7adf101cf54bd85e278421f8b9b89b2afaa0d87` |
| `AUDIT_BASELINE_SHA` | `e7adf101cf54bd85e278421f8b9b89b2afaa0d87` |
| Audit branch | `cursor/sub-p1-comprehensive-deep-audit-a403` |
| Predecessor discovery baseline | `3df2b60d96c02e0f56fafb5c0b191b3635d019d9` (CBE inventory generation) |
| Production baseline | **UNVERIFIED** for this audit (no new production access authorized) |
| P1R production evidence | Prior owner-authorized read-only 2026-12-08 — `EXPOSURE_FOUND` (HF-001); not re-run |
| Admitted Pricebook plan | P3–P7 @ `9993e65488c151a2612f809ce45091c00ade1635` — **integrity preserved** (read-only verification) |
| Admitted KPI amendment | **PENDING_EFFECTIVE** (HF-008) — not altered |
| Runtime mutations performed | **0** |
| Code changes in SUB P1 | **0** (documentation only) |

## Predecessor verification

| Check | Result |
|-------|--------|
| PR #2709 merged | **YES** @ `e7adf101cf54bd85e278421f8b9b89b2afaa0d87` |
| Merge SHA matches admission | **YES** |
| Certified HEAD `5bb186c2…` on PR branch | **YES** (commits `10ab039`, `5bb186c`, `8951c73` on PR head) |
| Linear git ancestry certified HEAD → merge | **NO** (squash merge); content equivalence attested via merged tree |
| CBE exact-head CI (certified HEAD) | **PASS** per `CBE_P0_FINAL_DISCOVERY_CERTIFICATION.md` (runs `49257406995` et al.) |

## Environment

Repository code inspection on Cloud Agent VM; no live Stripe objects; no org-specific production queries.