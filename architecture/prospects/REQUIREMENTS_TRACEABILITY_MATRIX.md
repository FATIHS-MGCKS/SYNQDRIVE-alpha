# PRS — requirements traceability matrix

**Legend:** Unit IDs from [`IMPLEMENTATION_UNIT_REGISTER.md`](IMPLEMENTATION_UNIT_REGISTER.md). **CLOSE** = engineering verification in P8; **GATE** = legal/production gate remains open.

**Row-level P0 finding closure:** [`FINDINGS_COVERAGE_MATRIX.md`](FINDINGS_COVERAGE_MATRIX.md) (F-001…F-026).

## Owner decisions (20/20)

| OD | Phase / units | Acceptance anchor |
|----|---------------|-------------------|
| OD-001 | P3–P5 / U-P3-004, U-P5-001 | Hybrid modernization: real API + evolve UI |
| OD-002 | P4 / U-P4-* | Bidirectional CSV contract |
| OD-003 | P3–P4 | Hybrid data architecture tables |
| OD-004 (amended) | P6 / U-P6-003 | Existing-prospect research only |
| OD-005 | P6–P7 / U-P6-007 | Professional pipeline FSM |
| OD-006 | P5 / U-P5-002 | Hybrid detail architecture |
| OD-007 | P7 / U-P7-001 | Guided conversion |
| OD-008 | P3,P5 / IAM | Platform-global MA |
| OD-009 | P8 | Certification-oriented compliance evidence |
| OD-010 (amended) | P7 / U-P7-004 | Manual compliance — no engine |
| OD-011 | P7 / U-P7-005 | Policy-based retention hooks |
| OD-012 | P6 / U-P6-007 | Conditional autonomous **jobs** not outreach |
| OD-013 | P4,P7 | Deterministic entity resolution |
| OD-014 | P4,P7 | Controlled import/sync |
| OD-015 | P6 / U-P6-006 | Hybrid AI lead scoring |
| OD-016 | P6 / U-P6-008 | Integrated tasks |
| OD-017 | P5 / U-P5-007 | Geographic view |
| OD-018 | P6 | Shared Mistral only |
| OD-019 | P8 | Full evidence certification |
| OD-020 | Coordinator contract | Governed autonomous execution post-admission |

## Owner parameters (4/4)

| OP | Units | Notes |
|----|-------|-------|
| OP-003 B | P6 U-P6-003 | CAPABILITY-C **OUT_OF_SCOPE** |
| OP-004 B | P6 U-P6-001 | EUR 30/mo budget |
| OP-012 A | P7 U-P7-004 | Manual compliance |
| OP-016 C | P9 docs | Production strategy deferred |

## P0 findings (23 negative + positive + hypothesis + unverified)

| Finding | Disposition | Primary units | Phase CLOSE |
|---------|-------------|---------------|-------------|
| F-001 … F-023 | Implement/fix | per inventory mapping below | P8 |
| F-024 | **PRESERVE** positive MFA | U-P3-006 | P8 evidence |
| F-025 | Production hypothesis | DV-004 | **GATE** |
| F-026 | Unverified PG | U-P3-010, U-P4-008 | P8 |

### P0 negative → unit mapping (summary)

| IDs | Units |
|-----|-------|
| F-001, F-005, F-010, F-015 | U-P5-001, U-P3-004 |
| F-002, F-003, F-008, F-009, F-020 | U-P4-*, U-P5-005 |
| F-004, F-006, F-007 | U-P6-003, U-P5-004 |
| F-011 | U-P7-001 (conversion gap) |
| F-012–F-019 | P3/P4/P5 split per FINDINGS_REGISTER remediation |
| F-021–F-023 | i18n, tests, alignment — U-P5-006, U-P8-003 |

Full row-level detail preserved in [`FINDINGS_REGISTER.md`](FINDINGS_REGISTER.md); this matrix links **closure ownership** to P8.

## P1 architecture findings

| AF | Disposition | Units |
|----|-------------|-------|
| AF-001 | ADDRESSED | P4 CSV v1.1 |
| AF-002 | ADDRESSED | U-P6-006 scoring |
| AF-003 | SUPERSEDED | — |
| AF-004 | **ADDRESSED** | U-P7-001 — Organizations duplicate-check consumer + conversion saga steps 1–4 (convert HTTP fail-closed) |
| AF-005 | **OPEN** (SSRF policy + offline harness **U-P6-005** + consolidated security Jest **U-P6-009**; live `web_search`/fetch **not** certified) | U-P6-005 OP-002 · U-P6-009 security specs |

## Deferred verifications (label reconciliation)

| ID | P0 label → P2 phase | Unit | GATE |
|----|---------------------|------|------|
| DV-001 | P1→**P3/P5/P8** | U-P3-010, U-P5-001, U-P8-002 | Engineering CLOSE P8 |
| DV-002 | P1→**P4/P8** | U-P4-008 | Engineering CLOSE P8 |
| DV-003 | P1→**P5/P8** | U-P5-009 | Engineering CLOSE P8 |
| DV-004 | P0+→**P9** | U-P9-001 | **GATE** production |
| DV-005 | Post-P1→**P9** | U-P9-001 | **GATE** production |
| DV-006 | Legal→**P7/P9** | U-P9-004 | **GATE** legal |