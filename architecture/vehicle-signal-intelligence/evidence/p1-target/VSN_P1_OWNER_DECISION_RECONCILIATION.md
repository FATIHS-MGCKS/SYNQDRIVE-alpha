# VSN P1 — Owner decision reconciliation

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_VSN_P1_OWNER_DECISION_RECONCILIATION` |
| **PR** | [#2804](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2804) |
| **Implementation** | **NOT AUTHORIZED** |
| **Stop** | `AWAIT_OWNER_OD_07_APPROVAL` |

## Owner-approved decisions (recorded)

Literal Owner selections from 2026-12-18 reconciliation message:

| ID | Owner choice | Recording |
|----|--------------|-----------|
| **VSN-OD-01** | **C+** | **C** — VSN/VSI under existing **Master Intelligence** route; **+** — explicit **two-tab** split (VSN catalog vs VSI operations), not title-only rename. Updates [`VSN_P1_UI_INFORMATION_ARCHITECTURE.md`](VSN_P1_UI_INFORMATION_ARCHITECTURE.md) intent. |
| **VSN-OD-02** | **B** | Add `licensePlate` API alias; deprecate `license` with compatibility window. |
| **VSN-OD-03** | **A+** | **A** — Owner approval per ontology key before enum/DB change; **+** — after **G3 catalog freeze**, maintenance batch cadence per prior register recommendation (**B**). |
| **VSN-OD-04** | **A+** | **A** — `mapping_revision` on profile root; **+** — per-signal mapping id (**B**) for **disputed** signals only. |
| **VSN-OD-05** | **A** | Global provider mappings only (no org overrides in initial slice). |
| **VSN-OD-06** | **A** | Owner-facing labels default; technical ids in drawer. |
| **VSN-OD-07** | **REQUIRES_REVISED_OPTION_D** | See § OD-07 below — **proposed Option D** pending Owner approval. |
| **VSN-OD-08** | **C+** | **C** — Owner-declared fleet subset for first freeze; **+** — admit separate **A** (DIMO batch sweep) only as future scoped operation. |
| **VSN-OD-09** | **C_then_B** | Implementation sequencing: **C** mapping registry + DIMO seed **first**, then **B** VSN UI read-only + VSI two-tab shell. |
| **VSN-OD-10** | **C** | Grant P0 docs baseline; runtime OBSERVED capability attestation remains separate from doc acceptance. |

## VSN-OD-07 — proposed Option D (pending)

**Question (unchanged):** Which HM reference corpus pins **declared intervals** at catalog freeze (G3)?

**Owner status:** Options **A**, **B**, and **C** from the original register are **not** approved as-is. Owner requested investigation of public machine-readable sources and a **revised Option D**.

### Option D (proposed) — versioned offline HM reference import

| Aspect | Decision design |
|--------|-----------------|
| **Name** | `HM_REFERENCE_IMPORT_VSN_v1` |
| **Corpus** | Pinned public artifacts only: `highmobility/open-api-specifications` (OpenAPI trio + Janus/Auto API **0002** JSON schemas), `highmobility/auto-api-json-schema` (**L13/capabilities**), docs snapshot **`llms-full.txt`** (SHA-256 pinned). |
| **Storage** | Offline blobs + manifest under VSN evidence / future `reference/hm/` import dir — **no** new production dependency on HM SDK packages (Java/Swift/Python HMKit). |
| **Signal inventory** | Generated from Auto API schema(s): native paths, types, enums; units when schema provides them else **UNKNOWN**. |
| **Intervals / packages / OEM** | Structured rows **extracted** from OEM guide content in `llms-full.txt` (and equivalent OEM guide pages), each row carrying `source_ref`, `delivery_method` where stated, and **UNKNOWN** where guides are silent. |
| **Explicitly excluded** | Airtable matrices, credentialed HM export APIs, HM sales/support contact, fabricated VIN-level compatibility. |
| **HM workstream** | No changes to HM admission plans; import tooling admitted only under future VSN implementation authorization. |

**Evidence:** [`VSN_P1_HM_REFERENCE_SOURCE_COVERAGE.md`](VSN_P1_HM_REFERENCE_SOURCE_COVERAGE.md), manifest [`hm-reference-import/HM_REFERENCE_IMPORT_VSN_v1_MANIFEST.yaml`](hm-reference-import/HM_REFERENCE_IMPORT_VSN_v1_MANIFEST.yaml).

**Owner action required:** Approve **Option D** as stated, reject, or amend (e.g. require Owner-signed OEM table QA gate before G3).

## Gate impact (informational)

| Gate | Before reconciliation | After Owner OD-01..10 (except OD-07 final) |
|------|------------------------|------------------------------------------|
| **G1** | `READY_FOR_OWNER_REVIEW` | **Architecture decisions largely resolved** — pending OD-07 |
| **G2** | `NOT_READY` | Unchanged until implementation admission |
| **G3** | `NOT_READY` | **Blocked on OD-07** + import manifest execution policy |

## Architecture governance

Substantive documentation reconciliation only; no runtime or API changes.