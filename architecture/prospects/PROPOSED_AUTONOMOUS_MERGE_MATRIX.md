# PRS — proposed autonomous merge authorization

**Effective:** Only after **Owner Plan Admission** pins immutable plan SHA.  
**Denials until then:** implementation merge **NO**; P2 docs PR **Owner merge only**.

| Phase | Proposed authorization |
|-------|------------------------|
| PRS-P2 (this plan) | **OWNER_MERGE_ONLY** |
| PRS-P3 | `AUTONOMOUS_MERGE_AFTER_OWNER_PLAN_ADMISSION_AND_ALL_GATES` |
| PRS-P4 | Same |
| PRS-P5 | Same |
| PRS-P6 | Same |
| PRS-P7 | Same |
| PRS-P8 | Same |
| PRS-P9 | `SEPARATE_OWNER_ADMISSION_REQUIRED` — no autonomous production execution |

Per-unit merge flags: see [`IMPLEMENTATION_UNIT_REGISTER.md`](IMPLEMENTATION_UNIT_REGISTER.md) column **Merge proposal**.