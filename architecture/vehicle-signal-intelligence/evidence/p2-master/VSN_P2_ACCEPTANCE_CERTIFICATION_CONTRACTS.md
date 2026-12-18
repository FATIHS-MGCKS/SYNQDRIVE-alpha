# VSN P2 — acceptance and certification contracts

Uses **existing gates only** (G1–G6, G2a, G3a, G3b). No additional governance gates.

## Per-phase exit contracts

| Phase | Must pass before exit |
|-------|------------------------|
| PH0 | Owner G4 admission recorded; Coordinator manifest; MOI fragment |
| PH1 | HM reconciliation doc; exclusivity owner = VO/HM; no HM code diff |
| PH2 | Import manifest pins; G3b QA; DIMO inventory updated; UNKNOWN policy demo |
| PH3 | Prisma migrate local; VSN unit tests; mapping revision tests (**OD-04**) |
| PH4 | VSI evaluator + registry guard tests green |
| PH5 | Admitted module: G2a trace match; regression tests |
| PH6 | `i18n:check`; Master intelligence E2E; **G1b** FEUX record |
| PH7 | Exact-HEAD CI success on phase branch; RBAC specs |
| PH8 | Four G5 bindings closed; P0 G2 per scope; Owner deploy attestation |

## G5 admission preconditions (all required before PH3 code)

1. Owner **IMPLEMENTATION_AUTHORIZED** for admitted slice.
2. **VSN-P1R-01** VO/HM exclusivity plan acknowledged in PH1.3.
3. **VSN-P1R-04/06/08** acceptance criteria written in PH3/PH2 charters.
4. HM read-only dependency matrix **no false completion claims**.

## G3 catalog freeze preconditions (Owner; not autonomous)

- **OD-08** fleet subset document approved.
- **G3a** mapping coverage for subset.
- **G3b** HM import QA on subset.
- Does **not** require G2 native OBSERVED for **declared** metadata.

## G6 production certification

- Owner deploy per DSRG with CI gate on **requested deploy SHA**.
- Post-deploy read-only reconciliation (PH1.4 pattern).
- **MERGED ≠ DEPLOYED ≠ PRODUCTION_VERIFIED** vocabulary.

## Independent review touchpoints

| When | Reviewer |
|------|----------|
| After Owner approves this P2 plan | Owner / optional second model |
| Before G3 freeze | Owner |
| PH8.3 | Independent architecture review (e.g. Grok 4.7 class) |
| Before merge to `main` each major phase | Coordinator §9 CI + exact HEAD |