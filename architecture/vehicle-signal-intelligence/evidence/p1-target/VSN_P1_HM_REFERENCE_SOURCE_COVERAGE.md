# VSN P1 — HM public reference source coverage (OD-07 investigation)

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_VSN_P1_OWNER_DECISION_RECONCILIATION` |
| **PR** | [#2804](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2804) |
| **Retrieval** | 2026-12-18 (read-only HTTP/GitHub API; no HM contact; no paid API; no Airtable export) |
| **HM workstream** | **Not modified** — inventory only |

## Investigation scope

Owner asked for machine-readable reference sources covering:

1. Native signal definitions and units  
2. OEM and model compatibility  
3. Model years and data packages  
4. Delivery methods  
5. Documented update intervals  

**Constraints honored:** no High Mobility outreach, no manual Airtable exports, no production SDK dependencies for corpus storage, no fabricated compatibility rows, no bypass of access restrictions.

## Source catalog (verified retrievable)

| ID | Source | Canonical URL / pin | Format | Role |
|----|--------|---------------------|--------|------|
| **S1** | Open API specifications | `github.com/highmobility/open-api-specifications` @ `20c0e4a476532721afd4e515175bb38cc765e602` | OpenAPI 3 YAML + JSON Schema | REST contract + **Janus** envelope + **Auto API 0002** payload schema |
| **S2** | Auto API split schemas | `github.com/highmobility/auto-api-json-schema` @ `b05b45ac46752b63781e137031fa9d0650228f89` | JSON Schema (`L13/capabilities/*.schema.json`, **45** files) | Per-capability signal trees (same semantic model as S1 data object) |
| **S3** | Docs corpus snapshot | `https://docs.high-mobility.com/llms-full.txt` | Plain text (GitBook export); SHA-256 `46f76a35664d643371148c15c6f72f18ebafe7203584f8848add5c2cbffe6b99` (~1.26 MiB) | OEM guides, MQTT/streaming narrative, **model/year interval tables** (prose/Markdown-in-text) |
| **S4** | OEM guides (web) | `https://docs.high-mobility.com/oem-guides` (+ per-OEM paths cited in S3) | HTML/GitBook | Human-readable compatibility; **same content largely duplicated in S3** |
| **S5** | Streaming Schema V2 | Documented in S3; envelope refs S1 `json-schema/janus/0002/spec.json` | Spec + examples | Push stream message shape (`version`, `application_id`, `vin`, `data`) |
| **S6** | MQTT V2 | Documented in S3 | Spec | Broker/topic; L13 payload uses Auto API JSON schema |
| **S7** | HM official SDKs (inventory only) | e.g. `auto-api-java`, `auto-api-swift`, `hmkit-python`, `hmkit-android` | Libraries | **Runtime encoders/decoders** — same Auto API; **not** chosen as VSN freeze corpus (Owner: prefer offline import over prod SDK deps) |
| **S8** | SynqDrive P0 pins | [`architecture/high-mobility/evidence/PROVIDER_CONTRACT_PIN_2026-12-09.md`](../../../high-mobility/evidence/PROVIDER_CONTRACT_PIN_2026-12-09.md) | SHA-256 for three OpenAPI files | Confirms S1 subset already pinned for HM provider contract |

### JSON Schema retrieval note

Paths under `https://docs.high-mobility.com/json-schema/...` returned **404** (GitBook does not host raw schema). Authoritative raw URLs:

- `https://raw.githubusercontent.com/highmobility/open-api-specifications/refs/heads/main/json-schema/auto-api/0002/spec.json` (**HTTP 200**, ~2.5 MiB, **45** top-level capability groups in `properties`)  
- `https://raw.githubusercontent.com/highmobility/open-api-specifications/refs/heads/main/json-schema/janus/0002/spec.json` (**HTTP 200**; root keys: `version`, `application_id`, `message_id`, `vin`, `data`)

## Coverage matrix (required dimensions × sources)

| Dimension | S1 Auto API 0002 | S2 capability schemas | S3 llms-full / S4 OEM guides | S1 `hm-eligibility-v1.yml` | HM SDKs (S7) | Airtable / paid API |
|-----------|------------------|-------------------------|------------------------------|------------------------------|--------------|---------------------|
| **Native signal definitions** | **FULL** — hierarchical capability → signal paths, types, enums | **FULL** (equivalent split) | Partial — examples + footnotes to S1/S2 | **NONE** | Encoded model (runtime) | **BLOCKED** / not used |
| **Units** | **PARTIAL** — unit metadata in schema where defined; not every leaf documents SI | Same as S1 | Sometimes stated in OEM tables | **NONE** | Same as S1 | **BLOCKED** |
| **OEM / brand compatibility** | **NONE** — schema is OEM-agnostic | **NONE** | **PARTIAL** — per-OEM guide sections | **PARTIAL** — illustrative brand examples in spec text; **not** a full machine matrix | N/A | Owner-restricted export |
| **Model / trim compatibility** | **NONE** | **NONE** | **PARTIAL** — tables and lists in OEM guides; some external links (e.g. VW fleet-interface) | **NONE** | N/A | **BLOCKED** |
| **Model years** | **NONE** | **NONE** | **PARTIAL** — `MY24` / `MY25` style rows in tables (e.g. Hyundai excerpt in S3) | **NONE** | N/A | **BLOCKED** |
| **Data packages** | **NONE** | **NONE** | **PARTIAL** — package names tied to signal sets and intervals per OEM | **NONE** | N/A | **BLOCKED** |
| **Delivery methods** | **NONE** (transport in S5/S6) | **NONE** | **GOOD** — MQTT push, streaming sinks, REST pull narrative | **`pull` / `push` enum** on eligibility responses | Transport helpers | N/A |
| **Documented update intervals** | **NONE** | **NONE** | **GOOD** — package/model frequency tables (Mercedes/VW/Hyundai/Kia/Ford/Polestar excerpts in P0B) | **NONE** | N/A | **BLOCKED** |

Legend: **FULL** = machine-parseable completeness for that dimension at schema level; **PARTIAL** = usable with offline extract + explicit gaps; **NONE** = not present; **BLOCKED** = intentionally not accessed.

## Remaining gaps (must not be fabricated)

| Gap ID | Description | Mitigation in proposed Option D |
|--------|-------------|----------------------------------|
| **G-HM-01** | No single public JSON file listing VIN-level OEM × model × package × signal availability | Freeze uses **parsed OEM guide tables** + **UNKNOWN** rows; future Owner-authorized Airtable remains out of scope |
| **G-HM-02** | Interval authority may disagree between REST pull docs, MQTT push (edge-triggered), and marketing samples | VSN records **delivery_method** + **source_ref** per declared interval; see P0B push-vs-pull note |
| **G-HM-03** | `hm-eligibility-v1` does not enumerate full brand/model matrix | Use S3 OEM sections only; eligibility for **delivery enum** + API shape |
| **G-HM-04** | MQTT/stream JSON schemas not SHA-pinned in HM provider P0 seal (HM-F-022) | Option D pins S1 janus/auto-api 0002 at commit SHA in import manifest |
| **G-HM-05** | SynqDrive DB `hm_compatibility_*` + seed script = starter scale (17 records / 289 signals) | **Not** reference SSOT; separate from public corpus import |
| **G-HM-06** | Unit coverage uneven across Auto API leaves | Mapping registry must carry **unit** from schema when present else **UNKNOWN** + manual Owner curation flag |

## Relation to prior options A / B / C

| Prior option | Status after investigation |
|--------------|----------------------------|
| **A** Airtable export | Still **blocked** by Owner constraint; only path to claimed-complete grid |
| **B** OEM guides + manual curation | **Necessary** for intervals/packages; insufficient alone for machine signal inventory |
| **C** HM platform API export | Defers to HM workstream; coupling + credentials; not used in this investigation |

**Sealed VSN-OD-07 Option D** combines **S1 + S2 + S3** as **`HM_REFERENCE_IMPORT_VSN_v1`** (manifest + pinned blobs), with OEM table extraction **without** claiming Airtable completeness. Import execution requires future **G5** admission; policy is sealed on P1.

## HM_REFERENCE_POLICY (Owner seal)

- Validate extraction accuracy and **source provenance** on every derived row.
- Preserve gaps **G-HM-01 … G-HM-06**; unknown compatibility stays **UNKNOWN**.
- No HM outreach, manual Airtable exports, paid API, production SDK dependencies, or empirical HM interval profiling.

## Cross-references

- P0B inventory: [`../p0b/P0B_HM_REFERENCE_INVENTORY.md`](../p0b/P0B_HM_REFERENCE_INVENTORY.md)  
- HM provider pin: [`../../../high-mobility/evidence/PROVIDER_CONTRACT_PIN_2026-12-09.md`](../../../high-mobility/evidence/PROVIDER_CONTRACT_PIN_2026-12-09.md)  
- Proposed Option D wording: [`VSN_P1_OWNER_DECISION_REGISTER.md`](VSN_P1_OWNER_DECISION_REGISTER.md) § VSN-OD-07  
- Import manifest template: [`hm-reference-import/HM_REFERENCE_IMPORT_VSN_v1_MANIFEST.yaml`](hm-reference-import/HM_REFERENCE_IMPORT_VSN_v1_MANIFEST.yaml)