# PDI-P1 — P2 implementation decomposition (reconciled with 9 Owner decisions)

**Not admitted:** autonomous implementation plan

## Parallelization

| Track | Phases | Can parallel with |
|-------|--------|-------------------|
| A — Core read UI | P2-BE-1 projections (no plate) + P2-UI-1 hub | P2-TEST-1 |
| B — Security | P2-SEC-1 plate serializer, MFA, search, revalidation | After IAM/VO coordination for blocked slices |
| C — UI completion | P2-UI-2 drawer + typeahead | P2-BE-1 |
| D — QA | P2-TEST-2 Playwright | After UI |
| E — Prod evidence | P2-PROD-1 | After merge |

## Phases (updated)

| Phase | Findings / reqs | Owner decisions | Blocker class |
|-------|-----------------|---------------|---------------|
| P2-BE-1 | F05, F06, F09, F10 | OD-001/002 | NON_BLOCKING |
| P2-TEST-1 | F-008 | — | NON_BLOCKING |
| P2-SEC-1 | F07, F-013, REQ-PLATE, REQ-MFA, REQ-VPICKER | SEC-GAP-001–003, OD-003/004 | **PDI-TD-IAM-MFA-001** = PHASE_SPECIFIC_BLOCKER for intelligence; plate/VO = COORDINATION |
| P2-UI-1 | F01–F03, F-011 | OD-001 | NON_BLOCKING |
| P2-UI-2 | F04, F-014, REQ-VPICKER | OD-001, SEC-GAP-003 | COORDINATION for picker backend |
| P2-TEST-2 | F-015 | — | NON_BLOCKING |
| P2-PROD-1 | F-016 | OD-005 | DSRG authorization |

## IAM / VO coordination gates

- **IAM:** Select and document `STEP_UP_ACTION` for `admin/master-intelligence/pdi/*` before removing fail-closed stub.
- **IAM:** Identify or create plate field permission hook consumed by PDI serializer.
- **VO:** Confirm operational search + install eligibility filter contract.

## Write scope

Unchanged — PDI module + MA UI + i18n keys; no IAM policy implementation in PDI-only PR without IAM workstream pairing.

## Production

Writes **DEFAULT_OFF** through all phases until separate Owner operational authorization.