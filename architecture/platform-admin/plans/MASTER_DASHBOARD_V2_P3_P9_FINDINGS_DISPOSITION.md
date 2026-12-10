# Master Dashboard V2 P3–P9 — findings disposition matrix (normative for execution)

**Status:** `CANDIDATE` — reconciled to `origin/main` @ `e7c86ae2e2fdc674622772a34f6a89d2719d08ca` (2026-12-10).  
**Resolves:** Independent review R02-001.

Columns: **Current status** · **Owner authority** · **Phase / PR** · **Acceptance** · **Verification** · **Closure**

Status vocabulary: `RESOLVED_ON_MAIN` · `OPEN` · `MITIGATED_P2` · `DEFERRED_APPROVED` · `BLOCKED_EXTERNAL`

---

## A. P0 audit findings (F01–F13)

Historical source: `PAD-EV-P0` (read-only audit). Runtime truth verified against `main` + P2A/P2B evidence.

| ID | Current verified status | Owning authority | Phase / PR | Acceptance | Executable verification | Closure |
|----|-------------------------|------------------|------------|------------|-------------------------|---------|
| F01 | `MITIGATED_P2` stale CRITICAL downgrade | Platform Admin | P3 · P3-PR3 | P3-SIG-09, A01 | `operational-status.regression.spec.ts` F01 + P3-SIG jest | Live monitoring uses observation time (PAD-DEC-011); stale critical never current |
| F02 | `MITIGATED_P2` FRESH gating for HEALTHY | Platform Admin | P3 · P3-PR3 | P3-SIG-02, A02 | F02 regression + P3-COV-02 | Verified HEALTHY only with complete fresh required signals |
| F03 | `MITIGATED_P2` optional critical path | Platform Admin | P3 · P3-PR3 | P3-SIG-03, A03 | F03 regression | Optional configured critical contributes only when fresh |
| F04 | `MITIGATED_P2` worker coverage INCOMPLETE | Platform Admin + Scaling | P3 · P3-PR3 | P3-SIG-07, A04 | F04 + queue-monitoring integration | Workers disabled → required coverage incomplete, not N/A |
| F05 | `OPEN` monitoring freshness vs composition | Platform Admin | P3 · P3-PR3 | P3-SIG-09, A05 | F05 + composer observation flags tests | `monitoringCollectedInComposition` false with authoritative poll observation |
| F06 | `RESOLVED_ON_MAIN` session/cache safety | Platform Admin | — | P2B.2 CACHE | CACHE matrix | No P3 reopen |
| F07 | `MITIGATED_P2` generic 5m TTL rejected | Platform Admin | P3 · P3-PR4 | P3-CACHE-02, PAD-CON-008 | operational-cache + per-signal TTL tests | Per-signal TTL from operational signal contract §2 |
| F08 | `MITIGATED_P2` stale Alertmanager | Platform Admin | P3 · P3-PR3 | P3-SIG-12, A08 | FIX04 regression | Stale alert evidence not current CRITICAL |
| F09 | `RESOLVED_ON_MAIN` partial refresh retention | Platform Admin | — | R2-04 | operational-projection.r2.test.ts | — |
| F10 | `RESOLVED_ON_MAIN` dashboard/sidebar parity | Platform Admin | P8 · P8-PR2 | S13, P8-UX-02 | vitest + Playwright | — |
| F11 | `RESOLVED_ON_MAIN` identity/session isolation | Platform Admin | — | P2B.2 R2 | operational-cache tests | — |
| F12 | `OPEN` six-evaluator duplication | Platform Admin | P3 · P3-PR2 | P3-ARC-01 | arch boundary spec + module graph test | Single read-model composer; no duplicate aggregations |
| F13 | `OPEN` production partial observability | Platform Admin | P3 · P3-PR3 | P3-COV-03 | disposable integration + BLOCKED prod read | Production completeness = `PRODUCTION_ONLY` attestation; repo CI uses fixtures |

---

## B. P1 authority bootstrap gaps

| ID | Current status | Authority | Phase / PR | Acceptance | Verification | Closure |
|----|----------------|-----------|------------|------------|--------------|---------|
| P1-GAP-19SIGNAL | `OPEN` threshold candidates not owner-bound | Platform Admin | P3 | P3-SIG-01..19 | Signal contract §2 + jest per row | OD-MD-SIGNAL-TTL-BUNDLE or explicit UNKNOWN |
| P1-GAP-OBS-SPLIT | `DEFERRED_APPROVED` Observability registry (PAD-DEC-010) | Platform Admin | P6 | P6-OBS-01 | consume observability module only | No new registry row without Owner |
| P1-GAP-CONTRACTS | `OPEN` no versioned dashboard v2 API schemas | Platform Admin | P3 · P3-PR1 | P3-CON-01 | `contracts/master-dashboard-v2/*.schema.json` CI diff | Schemas v1.0.0 published in repo |

---

## C. PAD-CON-001 .. PAD-CON-008

| ID | Current status (code @ main) | Phase / PR | Acceptance | Verification | Closure |
|----|------------------------------|------------|------------|--------------|---------|
| PAD-CON-001 | `OPEN` `platform-ops.service.ts` L16–19 imports projection | P3 · P3-PR3 | P3-ARC-03 | `master-dashboard-arch-boundary.spec.ts` forbids ops→dashboard imports; shared package path test | Evaluator in `shared/platform-operational-status/`; ops + dashboard consume |
| PAD-CON-002 | `OPEN` degraded→critical mapping | P3 · P3-PR2 | P3-DOM-01 | domain status jest matrix | DEGRADED ≠ CRITICAL unless owner mapping OD approves |
| PAD-CON-003 | `OPEN` backup 26h/48h/72h vs alert 48h | P3/P6 · P3-PR3, P6-PR5 | P3-SIG-17, P6-BAK-02 | resilience unit + alert fixture | OD-MD-BACKUP-THRESHOLD-ALIGN applied or UNKNOWN |
| PAD-CON-004 | `OPEN` queue code 10/50 vs monitoring service L111–112 | P3 · P3-PR3 | P3-SIG-06, P6-QUE-02 | queue-monitoring.service.spec + contract | OD-MD-QUEUE-THRESHOLD-ALIGN |
| PAD-CON-005 | `MITIGATED_P2` worker N/A vs incomplete | P3 · P3-PR3 | P3-COV-04 | F04 + scaling integration | — |
| PAD-CON-006 | `MITIGATED_P2` token mapping via `mapDimoDeveloperTokenStatus` | P3 · P3-PR2 | P3-SIG-10, AC12 | ac12 tests | Remove dead `token.status` reads |
| PAD-CON-007 | `OPEN` billing failedPayments warning in projection L106–107; overall from platform health | P6 · P6-PR2 | P6-SEP-01, P6-SEP-02 | regression: billing cannot elevate technical aggregate | Commercial attention channel only |
| PAD-CON-008 | `OPEN` 5m STALE_MS frontend/Ops | P3 · P3-PR4 | P3-CACHE-02 | vitest TTL per signal | Signal contract TTL table |

---

## D. Deferred approved P2 decisions (must not re-litigate)

| Decision | Status | Execution obligation | Phase |
|----------|--------|----------------------|-------|
| PAD-DEC-011 / OD-R2-01 | `DEFERRED_APPROVED` → P3 | Operational signal contract §4 | P3-PR3 |
| PAD-DEC-012 / OD-R2-02 | `DEFERRED_APPROVED` → P3 | §5 coverage + HEALTHY waiver removal criteria | P3-PR3 |
| PAD-DEC-013 / OD-R2-03 | `RESOLVED_ON_MAIN` observation-time semantics | Preserve | all phases |
| PAD-DEC-014/015 | `DEFERRED_APPROVED` → P6 | Action center + incident resolution | P6-PR6 |
| PAD-DEC-028 P3 not P2C blockers | `VALIDATED` | Planning allowed; execution gated separately | — |

---

## E. Versioned contracts and module boundaries (R02-003, R02-007)

| Artifact | Path | Version | Introduced |
|----------|------|---------|------------|
| Operational dashboard DTO (existing) | `platform-dashboard.types.ts` | v0 (P2) | shim until v1 readers |
| Master Dashboard V2 read model API | `architecture/platform-admin/contracts/master-dashboard-v2/README.md` | **1.0.0-candidate** | P3-PR1 |
| JSON Schema (section payloads) | `contracts/master-dashboard-v2/sections/*.schema.json` | 1.0.0 | per PR |
| Billing KPI port | `contracts/master-dashboard-v2/billing-dashboard-kpi-port.v1.ts` | 1.0.0 | P5-PR1 |
| Arch boundary enforcement | `backend/scripts/test/master-dashboard-arch-boundary.spec.ts` | — | P3-PR1 **new file** |

**Enforcement gate (installed):** Jest arch-boundary spec + existing `master-dashboard-p2b5-certification.sh` backend suite — **not** dependency-cruiser (not in repo).

---

## F. Dependency graph (summary; detail in PR_DAG doc)

```mermaid
flowchart TB
  subgraph P3spine [P3 spine]
    P3PR1[P3-PR1 scaffold contracts]
    P3PR2[P3-PR2 readers]
    P3PR3[P3-PR3 operational authority MON+COV]
    P3PR4[P3-PR4 redis cache]
    P3PR5[P3-PR5 perf budgets]
    P3PR6[P3-PR6 polling]
    P3PR7[P3-PR7 legacy API]
    P3PR1 --> P3PR2 --> P3PR3 --> P3PR4
    P3PR2 --> P3PR5
    P3PR4 --> P3PR6 --> P3PR7
  end
  P3PR7 --> P4
  P3PR7 --> P6prep[P6 contract prep parallel]
```

Closure of this matrix is **plan remediation complete** when every `OPEN` row has phase acceptance bound and Owner decisions flagged where policy required.