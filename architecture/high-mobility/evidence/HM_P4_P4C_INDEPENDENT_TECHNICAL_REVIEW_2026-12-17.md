# HM-P4 P4-C independent technical review (scope)

| Field | Value |
|-------|-------|
| **Reviewer role** | Independent P4-C technical reviewer (did **not** author P4-C scope or planned implementation) |
| **Reviewer agent** | `bc-4848bfcf-a993-5c08-a5b1-69871bce4ad4` |
| **Author agent (scope)** | `bc-365711d0-4d2c-56a3-a89c-4988ab4229cb` |
| **Reviewed artifact** | [`HM_P4_P4C_SCOPE_2026-12-17.md`](HM_P4_P4C_SCOPE_2026-12-17.md) + scope PR [#2788](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2788) |
| **Planned implementation ref** | branch `cursor/hm-p4c-implementation-29cb` |
| **Plan pin** | `f64c6ad6fec994689f202c7781cef9c6d46475d9` |
| **`origin/main` base @ review** | `a313625d87e3f68b76c87665a3aab3546bdc6ab3` (#2788 merge on `main`) |
| **Scope certified HEAD** | `6311615b93dd7cecb964c62b5b40214e42eb4acb` |
| **Review date** | 2026-12-17 (Europe/Berlin) |

---

## VERDICT: **PASS**

P4-C scope matches HM master plan §4 exit P4-C and **NC-06.2 / TE-05**: best-effort ClickHouse historical handoff after P4-B PG current-state commit, additive DDL on the existing engine, mirror/retry semantics, idempotent logical writes, real ClickHouse disposable CI — without PG+CH atomicity claims, bulk backfill, new infrastructure, or downstream routing (**NC-06.4**).

**Authorizes:** independent reviews merge; opening implementation PR on the enumerated write set.

**Does not authorize:** P4-D..E slices, HM-P4 phase exit, P5 consumers, P8 credentialed proof, production deploy, or DIMO `telemetry_snapshots` producer changes.

---

## Checklist

| Item | Assessment |
|------|------------|
| Prerequisite P4-B link-scoped PG current-state on `main` | **PASS** |
| Historical DDL additive under existing ClickHouse migrations path | **PASS** |
| `clickhouse-table-registry` registration + org/link identity fields | **PASS** |
| Post-PG-commit handoff; explicit non-atomic cross-DB semantics | **PASS** |
| Idempotency / MQTT replay + worker retry characterization | **PASS** |
| Mirror-retry / restart regression surfaces | **PASS** |
| Real ClickHouse integration CI (not in-memory substitute) | **PASS** |
| CH down → PG still committed; org isolation on CH rows | **PASS** |
| Routing remains no-op for trip/health/battery (**NC-06.4**) | **PASS** |
| HM + ClickHouse authority coordination called out | **PASS** |
| Out-of-scope (P4-D..E, P5, backfill, new cluster, deploy) | **PASS** |
| MCE: fragments only; sequencing scope → reviews → implementation | **PASS** |

---

## Residual notes

- Implementation must not widen HM writes into DIMO snapshot processors or alter `telemetry_snapshots` contracts.
- Cross-module DDL changes require ClickHouse/VDC authority updates in the same implementation PR.
- Dedupe key design should be validated against chosen engine/table semantics before merge.