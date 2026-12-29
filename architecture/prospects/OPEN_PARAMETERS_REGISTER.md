# PRS — open parameters register (reconciled)

**Strategic Owner decisions (PRS-OD-001…020):** **APPROVED** 2026-12-11 — not reopened here.

**P1 Owner parameter decisions:** **4 / 4 APPROVED** 2026-12-11 — see [evidence/P1_OWNER_PARAMETER_CONSOLIDATION.md](evidence/P1_OWNER_PARAMETER_CONSOLIDATION.md).

| ID | Approved option | Status | Effective phase | Blocking live activation |
|----|-----------------|--------|-----------------|--------------------------|
| PRS-OP-003 | **B** — INTENSIVE_DEEP_RESEARCH_EXISTING_PROSPECTS_ONLY | **APPROVED** | P6 implementation (post-P2 admission) | Legal + operational gates for live external research |
| PRS-OP-004 | **B** — DEDICATED_CONFIGURABLE_PRS_BUDGET (EUR 30/mo initial) | **APPROVED** | P6+ | Production budget config + legal |
| PRS-OP-012 | **A** — MANUAL_COMPLIANCE | **APPROVED** | P5–P7 UI/workflow | Legal lawful basis (OP-010) still required for scale |
| PRS-OP-016 | **C** — DEFERRED_PRODUCTION_DECISION (strategy → P9) | **APPROVED_DEFERRED_TO_P9** | P9 | Production release admission separate |

**Owner amendments recorded:** PRS-OD-004 narrowed (existing prospects only); PRS-OD-010 reconciled with manual compliance (no automated compliance engine).

---

## Legal approvals — NOT_GRANTED

| ID | Topic | Class | Permitted before approval |
|----|-------|-------|---------------------------|
| PRS-OP-009 | Retention period policy | **LEGAL_APPROVAL_REQUIRED** | Architecture; synthetic tests; no production retention execution |
| PRS-OP-010 | Processing lawful basis | **LEGAL_APPROVAL_REQUIRED** | Architecture; mocked provider tests; no real prospect PII transmission at scale |
| PRS-OP-011 | AI processor terms / DPIA | **LEGAL_APPROVAL_REQUIRED** | Architecture; disabled live research in non-prod without sign-off |

## Runtime verification — pending

| ID | Topic | Phase |
|----|-------|-------|
| PRS-OP-002 | SSRF-hardened fetcher + native Mistral web research path | P6 / DV |
| PRS-OP-015 | Performance / capacity SLOs | P8 |

## Technical parameters (P2 defaults — not Owner approvals)

| ID | Default proposal | Safe disabled state |
|----|------------------|---------------------|
| PRS-OP-001 | Reuse `mistralJsonModel` for structured research proposals | Fall back to configured json model |
| PRS-OP-005 | Max 25 prospects per AI batch job | Reject batch with explicit error |
| PRS-OP-006 | Semver `1.1.0` contract with `minReaderVersion` | Import rejects unsupported version |
| PRS-OP-007 | 10 MiB / 500 rows | HTTP 413 |
| PRS-OP-008 | See [LEAD_SCORING_CONTRACT.md](LEAD_SCORING_CONTRACT.md) v1.1.0 weights | Score job no-op |
| PRS-OP-013 | Permission slugs per [SECURITY_COMPLIANCE_CONTRACT.md](SECURITY_COMPLIANCE_CONTRACT.md) | IAM coordination PR |
| PRS-OP-014 | Geocode cache TTL 30d when pipeline armed (`PRS_GEOCODE_CACHE_TTL_DAYS` default 30) | **Default OFF (dual env gate + endpoint check)** — pipeline runs only when **`PRS_GEOCODE_WORKER_ENABLED=true` AND `PRS_GEOCODE_STORAGE_COMPATIBLE_AUTHORIZED=true`** (explicit `true` each) **AND** configured forward-geocode endpoint is storage-compatible (`isStorageCompatibleGeocodeEndpoint`; current code uses temporary `mapbox.places` → **pipeline stays off even if both env flags true**). Otherwise zero Mapbox/Redis/Prisma geocode writes/enqueue. Owner HOLD 2026-12-28. No permanent endpoint activation in repo. |

## External module dependency (open)

Organizations deterministic duplicate-detection API — see [CUSTOMER_CONVERSION_CONTRACT.md](CUSTOMER_CONVERSION_CONTRACT.md) (PRS-AF-004). **Not resolved** by AI scope change.

## AI provider / search

- **Mistral only** (PRS-OD-018).
- **External search service:** NOT_AUTHORIZED.
- **Autonomous new prospect discovery (CAPABILITY-C):** OUT_OF_SCOPE_BY_OWNER_DECISION (PRS-OP-003 Option B).