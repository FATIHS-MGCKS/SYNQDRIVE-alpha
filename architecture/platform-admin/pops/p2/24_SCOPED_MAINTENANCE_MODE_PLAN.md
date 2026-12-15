# POPS-P2 — Scoped maintenance mode plan (OD-17 Option B)

**Subphases:** POPS-P5.5 (persistence), POPS-P10 maintenance hardening, FE in POPS-P7.4  
**Owner binding:** OD-17 Option B — **scoped** maintenance windows (component/dimension), not global platform kill-switch.

## Semantics

| Concept | Rule |
|---------|------|
| Scope | Named platform component keys (e.g. `billing-ingestion`, `dimo-poll`, `email-dispatch`) |
| Effect | Suppresses **new** incident creation for scoped source; does not delete active incidents |
| Duration | `startsAt`, `endsAt` required; auto-expire job |
| Visibility | System tab shows active + scheduled windows |
| Authorization | `master.platform.ops.maintenance.manage` + **step-up MFA** |

## Data model (POPS-P5.5)

- Table `PlatformMaintenanceWindow` with org-global (platform) scope — Master Admin only.
- Link optional `incidentSuppressionFingerprint` for ingestion adapters (POPS-P5.x).

## Operational rules

- Maintenance does **not** bypass bilateral Billing acceptance (POPS-P11.3).
- Overlapping windows merge in UI with warning; server rejects impossible ranges.
- Audit: `maintenance.scheduled`, `maintenance.activated`, `maintenance.cleared`.

## Acceptance

- Adapter unit test: suppressed source does not open duplicate incidents during window.
- FE test: banner on System tab when active.
- Security: non-privileged operator receives 403 on write APIs.

## Non-goals (OD-17 B)

No customer-facing status page, no multi-day mandatory production parallel mode (OD-18 A separate).