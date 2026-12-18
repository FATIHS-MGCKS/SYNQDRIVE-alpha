# VSN P1 — Owner decision register

**Reconciliation:** [`VSN_P1_OWNER_DECISION_RECONCILIATION.md`](VSN_P1_OWNER_DECISION_RECONCILIATION.md) (PR [#2804](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2804)).

## Owner-approved — **FINAL SEAL** (2026-12-18)

Authoritative seal: [`VSN_P1_FINAL_OWNER_DECISION_SEAL.md`](VSN_P1_FINAL_OWNER_DECISION_SEAL.md).

| ID | Status | Choice |
|----|--------|--------|
| VSN-OD-01 | **SEALED** | **C+** |
| VSN-OD-02 | **SEALED** | **B** |
| VSN-OD-03 | **SEALED** | **A+** — on-demand approved batches; **no quarterly mandate** |
| VSN-OD-04 | **SEALED** | **A+** — root + per-signal revision refs when root insufficient |
| VSN-OD-05 | **SEALED** | **A** |
| VSN-OD-06 | **SEALED** | **A** |
| VSN-OD-07 | **SEALED** | **Option D** — `HM_REFERENCE_IMPORT_VSN_v1`; production SDK **denied** |
| VSN-OD-08 | **SEALED** | **C+** |
| VSN-OD-09 | **SEALED** | **C_then_B** |
| VSN-OD-10 | **SEALED** | **C** |

**Stop:** `AWAIT_INDEPENDENT_P1_REVIEW`.

---

## Options reference (original proposals)

Format: **VSN-OD-NN** — question, options, tradeoffs, **recommended** (non-binding at draft time).

---

## VSN-OD-01 — Master Admin navigation anchor

**Question:** Where do VSN and VSI tabs live in Master Admin IA?

| Option | Description | Tradeoffs |
|--------|-------------|-----------|
| **A** | Top-level **Intelligence** with VSN + VSI children | Clear product identity; adds nav item |
| **B** | Under **Vehicles** alongside Overview/DIMO/HM | Aligns with vehicle context; may crowd HM HM-P6 tree |
| **C** | Under existing **Master Intelligence** route with tab rename only | Minimal routing change; may hide VSN registry role |

**Recommended:** **A** — separates catalog (VSN) from operations (VSI) per two-tab contract.

---

## VSN-OD-02 — Organization vehicle list license field

**Question:** Canonical JSON field for license plate on org vehicle list API?

| Option | Description | Tradeoffs |
|--------|-------------|-----------|
| **A** | Rename API to `licensePlate` (breaking for any `license` clients) | UI fix one-shot; requires client audit |
| **B** | Add `licensePlate` alias; deprecate `license` | Backwards compatible; dual field period |
| **C** | Fix UI only to read `license` | Fastest; keeps misleading API name |

**Recommended:** **B** — matches P0 evidence and FE expectation with compatibility window.

---

## VSN-OD-03 — Ontology key growth process

**Question:** How are new `VsiCanonicalSignalKey` values admitted?

| Option | Description | Tradeoffs |
|--------|-------------|-----------|
| **A** | Owner approval per key before enum/DB revision | Slow; highest governance |
| **B** | Batch quarterly ontology revisions with Owner review | Predictable; lag for urgent keys |
| **C** | Engineering adds keys with architecture review only; Owner ratifies at freeze | Faster; risks drift before G3 |

**Recommended (draft):** **A** until **G3 catalog freeze**; then **B** for maintenance.

**Sealed (supersedes draft):** **A+** — on-demand Owner-approved **batch** revisions only; no mandatory quarterly schedule.

---

## VSN-OD-04 — Profile storage of mapping revision

**Question:** Where is `mapping_revision` recorded on profiles?

| Option | Description | Tradeoffs |
|--------|-------------|-----------|
| **A** | Profile root metadata field | Simple queries; profile JSON growth |
| **B** | Per-signal mapping id in profile v3 signals | Precise; larger payload |
| **C** | Separate join table profile_signal_mapping | Normalized; more joins |

**Recommended (draft):** **A** + optional **B** for disputed signals only.

**Sealed:** **A+** — per-signal mapping revision references whenever root revision alone cannot reconstruct mappings (includes disputed overlays).

---

## VSN-OD-05 — Per-organization mapping overrides

**Question:** Can tenants override global provider mappings?

| Option | Description | Tradeoffs |
|--------|-------------|-----------|
| **A** | Global only | Simplest; no tenant divergence |
| **B** | Org overrides with audit | Flexibility; support burden |
| **C** | Org overrides for declared intervals only | Middle ground |

**Recommended:** **A** for initial implementation; **C** only if Owner documents OEM contractual variance.

---

## VSN-OD-06 — Technical terminology in UI

**Question:** Default exposure of `canonical_signal_key`, native paths, FSD enums?

| Option | Description | Tradeoffs |
|--------|-------------|-----------|
| **A** | Owner-facing labels default; technical ids in drawer | Cleaner UX; more i18n |
| **B** | Technical ids visible with glossary tooltips | Power users; noise |
| **C** | Role-based: `MASTER_ADMIN` technical, others labels | RBAC complexity |

**Recommended:** **A** with optional **C** later.

---

## VSN-OD-07 — HM compatibility import source of truth

**Question:** Which HM reference corpus pins declared intervals at freeze?

| Option | Description | Tradeoffs |
|--------|-------------|-----------|
| **A** | Owner-authorized Airtable export → `HM_COMPATIBILITY_IMPORT_v1` | Complete grid; legal/import governance |
| **B** | Official OEM guides + selective manual curation | Partial; lower import risk |
| **C** | HM platform API export when HM workstream certifies | Best freshness; coupling to HM P8 |

**Recommended (draft):** **A** when Owner grants export; interim **B** does not satisfy G3 alone.

### Option D — versioned offline HM reference import (**SEALED**)

| Aspect | Description |
|--------|-------------|
| **D** | **`HM_REFERENCE_IMPORT_VSN_v1`:** pin at known commits/SHA-256: `highmobility/open-api-specifications` (OpenAPI trio + `json-schema/janus/0002` + `json-schema/auto-api/0002`), `highmobility/auto-api-json-schema` (`L13/capabilities/*`, 45 files), and `docs.high-mobility.com/llms-full.txt`. Offline importer builds (1) native signal inventory from Auto API JSON Schema, (2) sparse OEM/package/interval rows parsed from OEM guide text with `source_ref`, marking **UNKNOWN** where public docs are silent. **No** production HM SDK package dependency, **no** Airtable, **no** credentialed HM export API, **no** HM contact. |
| **Tradeoffs** | Strong machine signal/units coverage; **incomplete** VIN-level compatibility vs Airtable; interval rows require parse QA and push-vs-pull discipline (P0B). |
| **Evidence** | [`VSN_P1_HM_REFERENCE_SOURCE_COVERAGE.md`](VSN_P1_HM_REFERENCE_SOURCE_COVERAGE.md), [`hm-reference-import/HM_REFERENCE_IMPORT_VSN_v1_MANIFEST.yaml`](hm-reference-import/HM_REFERENCE_IMPORT_VSN_v1_MANIFEST.yaml) |

**Agent recommendation (post-investigation):** **D** satisfies Owner constraints better than **B** alone and avoids **A**/**C** restrictions.

---

## VSN-OD-08 — Fleet DIMO `availableSignals` union strategy

**Question:** How to close fleet-wide declared union gap (P0 deferral)?

| Option | Description | Tradeoffs |
|--------|-------------|-----------|
| **A** | Authorized batch DIMO HTTP sweep job | Cost; needs gates |
| **B** | Rely on P3A inventory reconcile only | Bounded; incomplete union |
| **C** | Owner-declared fleet subset for freeze | Pragmatic; explicit scope limit |

**Recommended:** **C** for first freeze; **A** as separate admitted operation.

---

## VSN-OD-09 — P1 implementation admission shape

**Question:** First implementation slice after architecture review?

| Option | Description | Tradeoffs |
|--------|-------------|-----------|
| **A** | Docs + read-only VSN registry APIs only | Low risk; limited value |
| **B** | VSN UI read-only + VSI two-tab shell | UX proof; FE heavy |
| **C** | Mapping registry + DIMO path seed from P0 inventories | Data foundation; no UX |

**Recommended:** Owner picks after **G2** subset plan — agent recommends **C** before **B**.

---

## VSN-OD-10 — P0 baseline acceptance elevation

**Question:** Does conditional P0 acceptance become **GRANTED** after P1 architecture review?

| Option | Description | Tradeoffs |
|--------|-------------|-----------|
| **A** | Grant P0 baseline only | Unblocks G4 planning |
| **B** | Hold until production CH + OBSERVED evidence | Strict; delays G4 |
| **C** | Grant P0 docs; separate attestation for observed capability | Separates doc vs runtime |

**Recommended:** **C** — consistent with P0 reconciliation recommendation.