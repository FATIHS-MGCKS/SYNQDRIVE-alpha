# Voice Assistant Platform — production baseline (P0)

| Field | Value |
|-------|-------|
| **Audit operation** | `SYNQDRIVE_VAI_P0_CURRENT_STATE_AND_AUTHORITY_AUDIT` |
| **Production mutation** | **NO** |
| **Provider mutation** | **NO** |
| **Live calls** | **NO** |

## Baseline status

| Surface | Status | Evidence |
|---------|--------|----------|
| Application health | **VERIFIED_READ_ONLY** | E-P0-04 |
| Deployed commit vs `origin/main` | **DRIFT** | E-P0-05 vs E-P0-01 |
| Voice feature flags on VPS | **UNVERIFIED** | E-P0-06 |
| DB counts (assistants, conversations, provider accounts) | **UNVERIFIED** | No read-only DB grant in P0 |
| Twilio/ElevenLabs provider inventory | **UNVERIFIED** | No provider API calls in P0 |
| Productive AI telephony E2E | **NOT EVIDENCED** | E-P0-07 still authoritative; no superseding acceptance doc |

## Reconciliation with July 2026 acceptance audit

The 2026-07-18 NO-GO (F-001–F-008) **cannot be closed** from repository evidence alone. Post-July work added Communication Center projection (C4/C9.2), `VOICE_BOOKING_READ_PORT`, and Master provisioning semantic audit — **implementation depth increased**; **production acceptance status unchanged** in authority until a new read-only production acceptance pass completes.

## P0 production read attempt (2025-12-11 UTC)

- SSH preflight: **PASS** (`cloud-agent-ssh-preflight.sh`)
- Commands: `git rev-parse` on `/opt/synqdrive/current`, public health check
- **Not performed:** `.env` inspection (permission denied), Postgres queries, provider REST, PSTN probes