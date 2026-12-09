# Provider contract pin (P0 final seal)

**Retrieval:** Read-only HTTP/GitHub API 2026-12-09. **Not** credentialed HM API calls.

| Source URL | Retrieved | Pin / notes |
|------------|-----------|-------------|
| https://docs.high-mobility.com/docs/webhooks.md | 2026-12-09 | Confirms `X-HM-Signature-256`, `X-HM-Delivery`, `fleet_clearance_changed` payload |
| https://docs.high-mobility.com/docs/oauth-2.0.md | 2026-12-09 | Sandbox token URI `https://sandbox.api.high-mobility.com/v1/access_tokens`; example VIN `2HM00000000000001` brand `sandbox` |
| https://docs.high-mobility.com/docs/vehicle-data/rest-api | Owner cited | **EVIDENCE_GAP** — agent re-fetch not repeated in seal pass |
| https://docs.high-mobility.com/docs/getting-started/fleet-clearance/activation-process | Owner cited | **EVIDENCE_GAP** — agent re-fetch not repeated in seal pass |
| https://www.high-mobility.com/pricing | Owner cited | **EVIDENCE_GAP** — commercial rules remain Owner-attested only |
| https://www.high-mobility.com/blog/how-to-simulate-live-updates-for-trips-and-mileage | Owner cited | Simulation narrative — not execution-tested |
| https://github.com/highmobility/open-api-specifications | 2026-12-09 | Repo `main` tree listed via GitHub API |

## OpenAPI file SHA-256 (`highmobility/open-api-specifications` @ `main`)

| File | SHA-256 |
|------|---------|
| hm-fleet-clearance-v1.yml | `66e4dd10ccf5ae850a345bee4bfd739964ea1950392e9391a494233b32b8b6d5` |
| hm-oauth-rest-v1.yml | `bcb7e6a723c8bb48d928275a3f832b13d4690f9c3b2a214d674f9ad2ca2ca3f5` |
| hm-eligibility-v1.yml | `ce867f76f1423d9ce1fa5a4cf05fa416c18c2db15aaf192dc14269c820c1f979` |

MQTT/stream JSON schemas: **not** pinned in P0 (HM-F-022 remains partial).

## Status

**PROVIDER_CONTRACT_PIN_STATUS:** **PARTIAL_CONFIRMED** — public docs + OpenAPI hashes pinned where fetched; pricing/activation pages Owner-cited; no sandbox/live parity claim; no provider execution proof.