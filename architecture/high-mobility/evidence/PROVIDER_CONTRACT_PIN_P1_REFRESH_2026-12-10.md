# Provider contract pin — HM-P1 refresh (public sources only)

| Field | Value |
|-------|-------|
| **Phase** | HM-P1 deliverable 2 |
| **Retrieval** | Read-only HTTP 2026-12-10 (no credentialed HM API, no sandbox activation) |
| **Supersedes** | Adds retrieval dates/hashes to [`PROVIDER_CONTRACT_PIN_2026-12-09.md`](PROVIDER_CONTRACT_PIN_2026-12-09.md) — prior file **preserved** |

## Fetched 2026-12-10

| Source URL | SHA-256 (body) | Notes |
|------------|----------------|-------|
| https://docs.high-mobility.com/docs/oauth-2.0.md | `c135a7099249c8cf2262945855b6a0a6215d065a058e6f60db19cdb725528c84` | Sandbox token URI pattern; example sandbox VIN |
| https://docs.high-mobility.com/docs/webhooks.md | `1e68051bed5328c78a5093cfef43f6eebca4de64619a9cdb9c1865ee7b038a8b` | `X-HM-Signature-256`, `X-HM-Delivery`, clearance events |
| https://github.com/highmobility/open-api-specifications `hm-fleet-clearance-v1.yml` @ `main` | `66e4dd10ccf5ae850a345bee4bfd739964ea1950392e9391a494233b32b8b6d5` | **Unchanged** vs P0 pin |

OpenAPI `hm-oauth-rest-v1.yml` and `hm-eligibility-v1.yml` hashes unchanged per P0 pin record.

## Remaining EVIDENCE_GAP (HM-F-003, HM-F-022)

| Topic | Status |
|-------|--------|
| https://www.high-mobility.com/pricing | **NOT_FETCHED** in P1 pass — commercial limits remain Owner-attested / P8 console |
| Activation process deep pages | **NOT_REPEATED** — P0 Owner citations preserved |
| MQTT/stream JSON schemas | **NOT_PINNED** — blocks simulator parity claims; P2/P4 implementation must not invent schemas |
| Live vs sandbox billing scope | **UNKNOWN** without authorized console or P8-D |

**P1_CONTRACTS_SEALED** does **not** require resolving HM-F-003 pricing gaps; it requires **documented** gaps and explicit P8 dependencies (see [`P1_FINDING_DISPOSITION_REGISTER_2026-12-10.md`](P1_FINDING_DISPOSITION_REGISTER_2026-12-10.md)).