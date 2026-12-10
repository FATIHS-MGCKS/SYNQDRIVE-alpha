# HM-P2 kickoff scope (readiness — no implementation)

| Field | Value |
|-------|-------|
| **Prerequisite** | **`P1_CONTRACTS_SEALED=YES`** on `main` |
| **Plan pin** | `f64c6ad6fec994689f202c7781cef9c6d46475d9` |
| **Normative contracts** | [`P1_NORMATIVE_CONTRACTS_2026-12-10.md`](P1_NORMATIVE_CONTRACTS_2026-12-10.md) (NC-01..NC-11) |
| **Status** | **IN_PROGRESS** — P2-A bounded PR open (`cursor/hm-p2-config-transport-security-4ad4`) |

## Objective (master plan §4 HM-P2)

Unified HM app configuration, transport/auth, MQTT lifecycle, webhook security (NC-01..NC-03), sandbox/live guards (HM-F-001, 002, 008, 014–017, 025–027), no canonical cutover or production config.

## Primary write set (bounded)

| Area | Paths (indicative) |
|------|-------------------|
| HM config | `backend/src/config/high-mobility.config.ts`, module config services |
| Auth / fleet clients | `backend/src/modules/high-mobility/*auth*`, `*fleet*`, `*mqtt*` |
| Webhooks | `high-mobility-webhook.controller.ts`, `high-mobility-webhook.service.ts` |
| Tests | negative contract suites per P2 exit matrix |

**Out of scope for P2:** VO canonical cutover (P3), telemetry persistence (P4), Master UI redesign (P6), credentialed simulator (P8-D).

## Cross-workstream guards

Refresh [`HM_ADMISSION_CROSS_WORKSTREAM_SNAPSHOT_2026-12-10.md`](HM_ADMISSION_CROSS_WORKSTREAM_SNAPSHOT_2026-12-10.md) before branch. Avoid Billing P3–P7 schema collisions; no Master Dashboard regression edits.

## Exit gates (summary)

P2-A..P2-D per plan §4; independent technical + security review; exact-head CI; no credentialed tests.

## Explicit denials

Production deploy, provider paid activation, Smartcar, `AUTHORITY_ACTIVE` promotion, P8-B/C/D.