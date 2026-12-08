# P0 finding → contract resolution traceability

| ID | Severity | Evidence class | Resolution | Phase |
|----|----------|----------------|------------|-------|
| RC-1 | HIGH | runtime Playwright | Preserve `selectedVersionId`; no auto-newest-DRAFT | P6 FE |
| RC-2 | HIGH | runtime | Tier mode in mandatory P2 composite SaveDraft; no discard PATCH | P2 BE + P6 FE |
| RC-3 | MEDIUM | runtime | Error surface + catch; map API errors | P6 FE |
| RC-4 | MEDIUM | runtime | Dirty guard | P6 FE |
| RC-5 | HIGH | runtime + probe P1 | Metadata fields + DTO validation | P6 FE + P2 BE |
| RC-6 | HIGH | runtime + probe P2 | Publish effective-date contract | P2 BE + P6 FE |
| RC-7 | HIGH | runtime + code | Delete command + archive confirm + full refs | P3 BE + P6 FE |
| RC-8 | CRITICAL | probe P7 | In-tx validation + locking | **P2 BE** (before FE expansion) |
| RC-9 | MEDIUM | probe P6 | 409 mapping | P2 BE |
| RC-10 | MEDIUM | probe P3 | Counter allocation + 409 | P2/P3 BE |
| RC-11 | LOW | probe P8 | semantic winner → 409 `CONCURRENT_PUBLISH`; exhausted lock/serialization budget → 409 `CONCURRENT_PRICE_BOOK_MUTATION` | P2 BE |
| RC-12 | MEDIUM | code | Lock all draft paths; atomic duplicate | P2 BE + P6 FE |
| RC-13 | HIGH | probe P5 | Trigger v3 `published_at` guard | P2 BE migration |
| RC-14 | HIGH | static code | assignable validator | P4 BE + P6 FE picker |
| RC-15 | MEDIUM | probe P10 | Full ref matrix for delete/archive | P3 BE |
| S-1 | HIGH | code | Tiered Stripe prices parity | P5 |
| S-2 | MEDIUM | runtime | UI mode gating | P6 FE |
| S-3 | MEDIUM | runtime | Disable draft manual map | P6 FE |
| S-4 | MEDIUM | code | OWN-04 no IAM change | **closed by decision** |
| S-5 | MEDIUM | code | retrieve + compare | P5 |
| S-6 | HIGH | code | Outbox on assign + schedule job | P4/P5 |
| S-7 | MEDIUM | code | Publish outbox catalog | P5 |
| S-8 | LOW | code | OWN-07 manual deactivation | P5 |
| S-9 | LOW | code | Fail-closed mode/config | P5 |

**Runtime-proven:** RC-1–7, S-2–3 (Playwright). **Probe-proven:** RC-8–11, RC-13, RC-15, partial RC-5–6. **Static:** RC-12, RC-14, S-1, S-4–9.

**RC-14 gap:** requires P4 integration test assigning DRAFT must 409 (new mandatory test).