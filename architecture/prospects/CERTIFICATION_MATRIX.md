# PRS — certification matrix (P8)

Engineering certification ≠ legal approval ≠ production deploy.

| Suite | Maps to | Mandatory on impl PRs |
|-------|---------|------------------------|
| `validate-module-registry.sh` | Registry | Yes (docs + code) |
| `validate-research-csv-contract.sh` | CSV 46-col | Yes when CSV touched |
| `npm test` prospects + PG integration | P3–P4 | Yes |
| Master Dashboard P2B.5 workflow | Platform | Yes (exact-head) |
| i18n `npm run i18n:check` | 9 locales | Yes when FE copy |
| Playwright MA prospects | DV-003 | P5+ |
| AI security specs (`prospect-ai-research-security.spec.ts` + url-policy / OP-002) | MISTRAL contract | P6+ (`PRS-U-P6-009`) |
| Budget concurrency tests | OP-004 | P6+ |
| Cross-module org conversion tests | AF-004 | P7 |
| Migration integrity tests | Migration plan | P3+ |

## P8 terminal scenarios (must PASS for engineering cert)

1. API list/detail matches DB (F-001 closure).  
2. CSV template empty; import preview → confirm → export → re-import without silent loss (DV-002).  
3. MA authenticated session list + import file (DV-003) — **not** claimed for production MFA (DV-005).  
4. Mistral research rejects unknown prospect id; batch max 25; budget hard stop at 100%.  
5. No autonomous outreach endpoints.  
6. Lead score components sum to 100; explainability payload present.  
7. Conversion saga blocks without Org duplicate API resolution or documented HOLD with Owner waiver.  
8. All 23 P0 negatives marked **CLOSED** or **ACCEPTED_RISK** with Owner record.

## Explicit non-PASS buckets

| Item | Status until |
|------|--------------|
| DV-004, DV-005 | Owner production read-only program |
| DV-006 | Legal approval OP-009–011 |
| AUTHORITY_ACTIVE promotion | Separate gate post-P8 |
| Production cutover | P9 Owner admission |