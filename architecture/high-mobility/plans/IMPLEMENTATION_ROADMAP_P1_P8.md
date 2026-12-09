# HM implementation roadmap (PROPOSED — gated, post-P0)

**Merge / deploy / provider activation: DENIED** until separate Owner admission per phase.

| Phase | Goal | Writes | Acceptance | Conflicts |
|-------|------|--------|------------|-----------|
| **HM-P1** | Owner decisions: sandbox commercial policy, doc pin, dual-app vs consolidated ops | Docs + billing/onboarding decision records only | Signed HM-DEC-P1-*; OpenAPI/MQTT schema SHA recorded | Billing P3–P7 active PRs — coordinate quantity rules |
| **HM-P2** | Sandbox isolation hardening | Config guards, env validation, webhook dev parity policy | `SANDBOX_ISOLATION_ASSESSMENT` → **SAFE_WITH_GUARDS** in disposable env | None on runtime without admission |
| **HM-P3** | Fleet clearance + HM_ONLY convergence test fleet | Feature flags **only** with Owner ack; harness VINs | V2B harness green + no accidental billing | Vehicle Onboarding authority |
| **HM-P4** | Telemetry persist + replay infrastructure | Optional clickhouse mirror decision | Dedupe + retention tests | DIMO data plane boundaries |
| **HM-P5** | Downstream consumers (trip, health, VDC profile) | Routing service implementations | Consumer module sign-off each edge | Trip FSM, VDC, Rental Health |
| **HM-P6** | Master Admin observability + i18n | UI badges, locale keys | `i18n:check` + FEUX contract | Master Dashboard concurrent work |
| **HM-P7** | Sandbox certification CI | New integration suite with credentialed secrets in CI vault | HM-CERT-01..07 green | CI capacity |
| **HM-P8** | Live readiness | Production read-only audit + Owner deploy authorization | PRODUCTION_VERIFIED evidence separate from merge | DSRG deploy gates |