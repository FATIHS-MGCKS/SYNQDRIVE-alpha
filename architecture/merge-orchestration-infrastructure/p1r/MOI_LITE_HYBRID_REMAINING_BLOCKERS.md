# MOI Lite Hybrid — remaining technical blockers

Owner architecture approval **does not** resolve runtime certification.

| ID | Topic | Status |
|----|-------|--------|
| BLK-EXCLUSIVE-MERGE | App + ruleset negative tests | OPEN — LITE-04 |
| BLK-INTENT-DURABILITY | Trusted intent persistence | CONDITIONAL — LITE-02 |
| BLK-QUEUE-OVERFLOW | >100 pending / canceled runs | OPEN — reconciliation design approved |
| BLK-FAIRNESS | Starvation prevention | OPEN — LITE-02+04 |
| BLK-RULESET-ENFORCE | Future merge exclusivity on main | OPEN — O-01 evidence only |
| BLK-COST-RUNTIME | Zero incremental cost under load | CONDITIONAL — O-02 + LITE-04 |
| BLK-CURSOR-WAKE | 24/7 autonomous wake | OPEN — documented ceiling |
| BLK-MODE-EXCLUSIVITY | Dual authority prevention | OPEN — transition tests |
| BLK-LEDGER-DETERMINISM | Both modes | CONDITIONAL — LITE-01 |
| BLK-CRASH-MERGE | Ambiguous merge recovery | OPEN — LITE-02+04 |

P1 blockers **MOI-P1-BLK-RULESET-VISIBILITY**: **CLOSED** (Owner O-01). **MOI-P1-BLK-WAKE**: **OPEN**.