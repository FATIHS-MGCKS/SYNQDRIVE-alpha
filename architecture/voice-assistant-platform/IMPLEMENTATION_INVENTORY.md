# Voice Assistant Platform — implementation inventory (P0, reconciled)

**Repository baseline:** `origin/main` @ merge into PR #2622 (2026-12-11)  
**Primary status:** exactly **one** class per inventory row (mutually exclusive).

## Classification counts (authoritative)

| Primary class | Existing rows | Notes |
|---------------|--------------:|-------|
| VERIFIED_ACTIVE | 17 | Wired + characterized tests or fail-closed security |
| IMPLEMENTED_UNVERIFIED | 51 | Substantive code; no production E2E |
| PARTIALLY_IMPLEMENTED | 11 | Gated, staging-only, or incomplete path |
| DISABLED | 5 | Default-off flags / dormant HTTP |
| MOCK_ONLY | 2 | Playwright mocked E2E |
| LEGACY | 4 | Parallel older path still referenced |
| DUPLICATE | 2 | Two persistence paths same concern |
| UNKNOWN | 4 | Repo present; production runtime not verified |
| **COMPONENTS_EXISTING_TOTAL** | **96** | **Sum = 96** |
| MISSING (expected capability absent) | 4 | Not in existing row count |
| **COMPONENTS_TOTAL (scope universe)** | **100** | 96 existing + 4 missing |

**Prior ERRATA:** `EXISTING_COMPONENTS_TOTAL=118` used multi-label counting; **do not use**.

### Missing expected (4)

1. Twilio Media Streams handlers  
2. ElevenLabs official Node SDK (uses HTTP client)  
3. Browser Twilio Voice SDK / access-token surface  
4. SIP trunk integration (no evidence)

## Enumerated inventory rows (96) — summary by layer

| Layer | Rows | Primary mix |
|-------|-----:|-------------|
| Backend Nest modules (7 logical + workers) | 18 | VA 6, IU 8, PI 2, DIS 2 |
| HTTP route groups | 12 | VA 4, IU 6, DIS 2 |
| Prisma voice models (17 models) | 17 | VA 17 |
| Provider adapters (Twilio + EL) | 14 | VA 4, IU 8, PI 2 |
| Queues / schedulers | 4 | VA 3, DIS 1 |
| Frontend Master control plane | 8 | IU 6, PI 1, MOCK 1 |
| Frontend org + CC voice | 15 | IU 13, PI 2 |
| Frontend hooks / ops utilities | 8 | IU 6, LEG 2 |
| Cross-cutting config / flags | 8 | DIS 3, PI 3, IU 2 |
| Communication projection + ops | 6 | IU 5, VA 1 |
| MCP gateway + booking port | 6 | IU 4, DIS 1, VA 1 |
| **Total** | **96** | |

Row-level detail: July `VOICE_AI_RUNTIME_BASELINE_2026-07-17.md` + P0 backend/FE subagent inventories; conflicts resolved per primary-status rule above.

## SDK

| Package | Version | Class |
|---------|---------|-------|
| `twilio` | `^6.0.2` | VERIFIED_ACTIVE (dependency) |
| ElevenLabs SDK | — | MISSING (HTTP client used) |

## Integration topologies (no selection)

EL native Twilio import · SynqDrive TwiML bridge · custom outbound TwiML — see `PROVIDER_CAPABILITY_MATRIX.md`.