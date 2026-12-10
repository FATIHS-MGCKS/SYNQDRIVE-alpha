# PDI-P1 — Feature parity target matrix

**Source:** [PDI_P0_TAB_FEATURE_PARITY_MATRIX.md](PDI_P0_TAB_FEATURE_PARITY_MATRIX.md) · **Decision:** OD-PDI-001

Legend: **Dest** = destination in unified hub · **AC** = acceptance criterion

| P0 capability | Stock | Mon | Dest in V2 | AC |
|---------------|:-----:|:---:|:-----------|:---|
| Shared page header | Y | Y | Unified header | Single header instance |
| Primary metrics | P | Y | Expanded KPI row | All summary API fields used or explicitly deferred in UI spec |
| Inventory search | Y | N | Filter bar | Same backend `search` |
| Status / model / location filters | Y | N | Filter bar | Owner org filter added (API exists) |
| Pagination | N | N | Table footer | offset/limit wired; stable sort |
| Primary data table | Y | Y | **One** table | No second monitoring-only table |
| Row → detail | Y | N | All rows | `physicalDeviceId` on drift rows |
| Manual intake | Y | N | Header action | Unchanged mutation gates |
| Refresh | Y | Y | Header + optional auto | |
| Identity drift evaluation | N | Y | Columns + filter | Uses live snapshot or list enrichment |
| Vehicle label + plate | N | Y | Vehicle column | Label always; plate **PDI-SEC-GAP-001** default-deny |
| Broad vehicle list picker | Y (detail) | N | Install typeahead | **PDI-P1-REQ-VPICKER-001** replaces `listAll(300)` |
| DIMO token column | N | Y | Optional column / detail | Authorized only |
| Serial compare | P | Y | Detail + optional column | Masking preserved |
| Deep link open detail | Y | N | URL query on hub | Preserved |
| Lifecycle actions | Y | N | Detail drawer | Writes default-off prod |
| PDI intelligence panel | Y | N | Detail drawer section | Read-only |
| Assignment/audit history | Y | N | Detail drawer tabs | Localized event kinds |
| Loading state | P | Y | `MasterLoadingState` hub-wide | |
| Error state | P | Y | Dedicated list error i18n | Fixes F-011 |
| Empty state | Y | Y | Unified empty | |
| i18n | Y | Y | Extended keys | 9 locales |
| MFA on writes | Y | N/A | Backend only | Unchanged |

## Parity acceptance (certification)

1. Automated checklist mapping each **Y** row in P0 matrix to a V2 test case ID ([PDI_P1_VERIFICATION_CERTIFICATION_CONTRACT.md](PDI_P1_VERIFICATION_CERTIFICATION_CONTRACT.md)).
2. No P0 **Y** capability removed without row marked **N** with Owner-approved replacement.
3. Identity-only columns clearly labeled (not lifecycle status).