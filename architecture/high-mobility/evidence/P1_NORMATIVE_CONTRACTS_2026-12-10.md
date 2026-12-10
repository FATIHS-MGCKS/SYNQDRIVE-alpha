# HM-P1 normative contracts (repository-sourced)

| Field | Value |
|-------|-------|
| **Phase** | HM-P1 deliverable 3 |
| **Status** | **PROPOSED_NORMATIVE** — sealed for P2+ implementation reference |
| **Plan pin** | `f64c6ad6` / SHA-256 `483550f08b1a…` |
| **Owner decisions** | HM-OWN-01 … HM-OWN-36 mapped in [`P1_FINDING_DISPOSITION_REGISTER_2026-12-10.md`](P1_FINDING_DISPOSITION_REGISTER_2026-12-10.md) |

No new Owner-level product decisions. Where public provider facts are **EVIDENCE_GAP**, implementation must **HOLD** rather than invent.

---

## NC-01 — Single HM app configuration per deployment environment

**Intent (HM-OWN-10):** Exactly one HM OAuth application identity per SynqDrive deployment environment (live **or** sandbox), consolidating Health + Telemetry scopes.

| Rule | Detail |
|------|--------|
| NC-01.1 | Runtime must not enable two active HM app containers with conflicting `ENV` (live vs sandbox) against the same PostgreSQL tenancy. |
| NC-01.2 | Configuration validation (P2) rejects contradictory enabled apps; disabled app is safe; missing credentials is not-live. |
| NC-01.3 | Legacy dual-container rows may exist until migration completes; readers must not assume two live outbound transports in target state. |
| Repository today | `high-mobility.config.ts` still models **dual** apps — **target** is consolidation per HM-OWN-10; migration rules in NC-07. |

## NC-02 — Outbound REST / MQTT environment integrity

| Rule | Detail |
|------|--------|
| NC-02.1 | REST base URL must follow HM docs: live `https://api.high-mobility.com`, sandbox `https://sandbox.api.high-mobility.com` when `ENV=sandbox`. |
| NC-02.2 | Default `ENV=live` when unset (HM-F-001) is **non-compliant** with NC-02 safe-operator expectation — repaired in P2 with explicit operator warning + validation. |
| NC-02.3 | MQTT broker/topic must be validated against console snippet for active app; sandbox topic segment must be provable before credentialed connect (P2/P8). |

## NC-03 — Inbound webhook identity and verification

**Public contract:** HMAC-SHA256 over raw body, header `X-HM-Signature-256`, delivery id `X-HM-Delivery` ([`webhooks.md`](https://docs.high-mobility.com/docs/webhooks.md) pin in P1 refresh).

| Rule | Detail |
|------|--------|
| NC-03.1 | Verify using **raw body** and constant-time compare; fail-closed in production when secret configured. |
| NC-03.2 | Persist `X-HM-Delivery` (or equivalent) for idempotency; reject duplicates. |
| NC-03.3 | Parse nested `fleet_clearance_changed` payloads per pinned OpenAPI/docs — retire flat legacy DTO as sole handler (HM-F-027). |
| Repository today | `x-hm-signature` legacy header (HM-F-025); no delivery persistence (HM-F-026). |

## NC-04 — Canonical onboarding and provider exclusivity

**Intent (HM-OWN-02, 04, 08):** HM registration mutates **VehicleOnboardingCase** / readiness / activation under Vehicle Onboarding authority — no parallel ACTIVE vehicle creation.

| Rule | Detail |
|------|--------|
| NC-04.1 | No new `DIMO_PLUS_HM` links; legacy cohort governed by NC-07. |
| NC-04.2 | At most **one** active telemetry provider link per `Vehicle.id` at activation time (transactional). |
| NC-04.3 | HM clearance **pending** resumes case — must not set registry ACTIVE prematurely (VO-02). |
| NC-04.4 | Activation emits single canonical outbox event rail — no HM-local billing hook (VO-05, HM-OWN-06). |
| Repository today | `VEHICLE_REGISTRATION_HM_ONLY_CANONICAL_ENABLED` default false (HM-F-006). |

## NC-05 — Provider switch, disconnect, offboard

| Rule | Detail |
|------|--------|
| NC-05.1 | Distinguish disconnect, reconnect, switch, canonical offboard (HM-OWN-07). |
| NC-05.2 | Provider switch preserves `Vehicle.id` and history; no double activation (VO-06). |
| NC-05.3 | Org offboarding live DELETE guarded — no unintended fleet mutations during tests (HM-F-014, HM-OWN-19). |

## NC-06 — Telemetry normalization and persistence

| Rule | Detail |
|------|--------|
| NC-06.1 | Normalized signals carry provider, app/env, link id, event-time, ingestion-time, schema version. |
| NC-06.2 | Current state in PostgreSQL; historical stream in existing ClickHouse per HM-OWN-16/26. |
| NC-06.3 | Pre-activation provider mirrors are **not** operational registry state (TE-03). |
| NC-06.4 | No HM downstream trip/health/battery invocation until P5 scope (HM-F-004/011 deferred). |

## NC-07 — Controlled legacy migration and config rollout

| Rule | Detail |
|------|--------|
| NC-07.1 | Dual-app → single-app migration uses explicit feature phases; rollback preserves readers for historical `hm_vehicle_reference` rows. |
| NC-07.2 | DB constraints: respect existing `@@unique` on `HighMobilityVehicle`, `hm_stream_message_id`, latest-state keys — extend only via owned migrations in P2–P4. |
| NC-07.3 | No destructive production cohort repair without P8 Owner authorization. |

## NC-08 — Minimal connectivity projection (VDC)

| Rule | Detail |
|------|--------|
| NC-08.1 | Expose provider-neutral connection/clearance/freshness for HM vehicles without DIMO hardware inference (HM-OWN-27). |
| Repository gap | HM-F-010 — P5 delivery. |

## NC-09 — Master Admin vehicle UI

| Rule | Detail |
|------|--------|
| NC-09.1 | Single registration entry from Vehicles > Overview (HM-OWN-29). |
| NC-09.2 | Hybrid provider subviews; no Health/Telemetry split tabs in target UX (plan §3.6). |
| NC-09.3 | Nine-locale keys for new/changed copy (HM-F-019 tracked P6). |

## NC-10 — Billing integration (test scope)

| Rule | Detail |
|------|--------|
| NC-10.1 | Bill on canonical `VEHICLE_ACTIVATED` / offboard events only — existing Stripe TEST guards (HM-OWN-21). |
| NC-10.2 | `retroactiveAuthorized` remains event-time semantics — not a defect (HM-F-007). |
| NC-10.3 | Do not arm `VEHICLE_REGISTRATION_CONVERGENCE_BILLING_SINGLE_RAIL` (HM-F-015). |
| NC-10.4 | P7 certification waits for **certified** Billing P3–P7 on `main` (cross-workstream). |

## NC-11 — Test scope and same-server safety (P7/P8 boundary)

| Rule | Detail |
|------|--------|
| NC-11.1 | Credentialed HM writes and Stripe TEST charges require P8-D authorization and allowlisted test org. |
| NC-11.2 | P1–P7 repository tests use disposable DB/fixtures only. |

---

## Decision / VO reconciliation index

| Owner / VO | Contract sections |
|------------|-------------------|
| HM-OWN-10, 12 | NC-01, NC-02, NC-03 |
| HM-OWN-02, 04, 08, 29 | NC-04, NC-09 |
| HM-OWN-07, 03 | NC-05 |
| HM-OWN-14, 16, 25, 26 | NC-06 |
| HM-OWN-17–23 | NC-10, NC-11 |
| VO-DEC-OWN-3, 5B | NC-04 — readiness profiles unchanged by HM plan body |

Full 36× mapping: disposition register §Owner matrix.

## P8 prerequisites called out

- Existing live HM cohort unknown (HM-F-012) — read-only Production audit in P8-B.
- Stripe runtime mode unverified on shared server — P8-B/C gate.
- MQTT schema pin incomplete — P8-D may record `NOT_SUPPORTED_BY_SIMULATOR` per scenario.