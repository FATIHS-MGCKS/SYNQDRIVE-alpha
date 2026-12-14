# SUB P1 — Owner observation revalidation

Organization context: **F.S Mobility Services** — **not mutated**; symptoms **not root-caused in production** in P1.

| ID | Disposition | Evidence summary |
|----|-------------|------------------|
| OBS-001 | **CONFIRMED_RISK** | MA org tab shows raw cancelled status; aligns with billing row |
| OBS-002 | **CONFIRMED_BY_DESIGN** | Catalog assign independent of subscription (SUB-F-002) |
| OBS-003 | **CONFIRMED_STRUCTURAL** | Dual plane (SUB-F-001) |
| OBS-004 | **PARTIAL_GAP** | Discount APIs exist; UX/Stripe gaps (SUB-F-016) |
| OBS-005 | **PARTIAL_SUPPORT** | 100% window in API; E2E+Stripe incomplete |
| OBS-006 | **CONFIRMED** | Multi-API MA surfaces (SUB-F-007) |
| OBS-007 | **CONFIRMED** | Dead MA PM tab (SUB-F-009); STI owns execution |
| OBS-008 | **PLAUSIBLE_UNVERIFIED** | Eager fetches (SUB-F-010) |
| OBS-009 | **PLAUSIBLE_UNVERIFIED** | Invoice chain; needs STI+runtime (SUB-F-021) |
| OBS-010 | **PARTIAL** | Portal yes; SetupIntent unused (SUB-F-022) |
| OBS-011 | **CONFIRMED** | Holistic NO-GO with HF-005/006 (SUB-F-027) |

`FS_MOBILITY_ROOT_CAUSE_STATUS`: **UNVERIFIED** — symptoms **consistent** with SUB-F-001/003/007/008; **no org-scoped runtime trace** authorized.