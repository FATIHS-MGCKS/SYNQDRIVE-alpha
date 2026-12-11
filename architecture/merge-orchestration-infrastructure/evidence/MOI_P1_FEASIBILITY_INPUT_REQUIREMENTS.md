# MOI P1 — Target architecture and technical feasibility (input requirements)

**Authorized by:** Owner decisions MOI-OD-001 … MOI-OD-015 (consolidated 2026-12-11)  
**P1 execution:** **NOT** authorized by P0 consolidation — separate admitted operation required.

P1 must **determine and demonstrate** (or explicitly classify unavailable):

1. Secure **exclusive merge enforcement** on existing GitHub repository and user-account tariff.
2. Dedicated MOI GitHub App **permission matrix** (least privilege, no bypass).
3. Suitable **ruleset mechanisms** and alignment with mandatory checks (incl. `CI gate (all critical jobs)` vs visible `S4A PostgreSQL integration` only).
4. Independent enforcement of certification and review gates (no behavioral-only reliance).
5. **Separation** of merge credentials from untrusted PR/build execution.
6. **Durable repository-native queue state** (admission, leases, fencing).
7. **Atomic** admission and race-safe lease fencing.
8. **Crash recovery** and idempotent merge processing.
9. **Integration SHA** generation and **merged-content equivalence** proof.
10. Event-based Progress Ledger architecture and validators.
11. **Normal vs Legacy** ledger generation contract (MOI-P1-BLK-LEDGER-MODE).
12. **Actual Cursor** recovery / wake-up capabilities (honest classification).
13. Free runner, API, artifact, storage, and Cursor consumption headroom.
14. **Enforceable zero incremental cost** (EUR 0) under real usage.
15. Fair scheduling, starvation prevention, backpressure (≥10 WS **design** target).
16. Safe **Normal → Legacy Fallback** transitions and **reactivation** reconciliation (queue vs GitHub truth).
17. Existing workstream migration without lost progress or valid evidence.
18. Owner-required setup prerequisites (App install, ruleset export, `allow_update_branch`, V1.1 merge).

## Open technical blockers (pre-P1 classification)

| ID | Topic |
|----|-------|
| MOI-P1-BLK-LEDGER-MODE | Normal vs Fallback deterministic ledger generation |
| MOI-P1-BLK-DURABLE-STATE | Repo-native atomic queue/lease/recovery |
| MOI-P1-BLK-COST | Zero-cost secure exclusive merge |
| MOI-P1-BLK-WAKE | Autonomous agent resumption without fabrication |
| MOI-P1-BLK-CAPACITY | ≥10 concurrent WS on measured free resources |
| MOI-P1-BLK-MODE-EXCLUSIVITY | Prove single active merge authority |
| MOI-P1-BLK-RULESET-VISIBILITY | Reconcile API 403 / partial ruleset view with Owner export |

If secure zero-cost implementation is **unavailable**, outcome must be **Legacy Fallback retention** (MOI-OD-013) — **not** mandatory gate weakening.