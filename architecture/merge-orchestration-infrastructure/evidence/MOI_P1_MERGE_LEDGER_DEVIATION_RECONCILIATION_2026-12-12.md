# MOI — P1 merge ledger deviation reconciliation

| Event | Detail |
|-------|--------|
| #2630 merged | P1 architecture on `main` @ `aca1c0e71` |
| Ledger at merge | `MOI-P1-TARGET-ARCHITECTURE` remained **OPEN** (premature certification row missing) |
| Corrective PR | [#2631](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2631) — **OPEN**, conflicts with `main` @ `aa826c2d8` |
| P1R remediation | This PR appends frozen P1 OPEN + **MOI-P1-MERGED** + **MOI-P1R** row |

**Owner action:** Merge P1R PR; close or rebase #2631 if superseded by P1R ledger rows.