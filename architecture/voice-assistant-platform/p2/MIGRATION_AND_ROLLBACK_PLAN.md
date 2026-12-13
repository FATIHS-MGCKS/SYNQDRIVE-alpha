# VAI P2 — Migration and rollback plan

**MIGRATION_ROLLBACK_PLAN_COMPLETE=YES**

## Schema

- Prisma migrations in **I-01** (disposable CI DB first).
- COL-03: migrate `TwilioWebhookEvent` into `VoiceProviderWebhookEvent` or unified view (**I-02**).
- COL-01: ensure CC projection keys stable on `VoiceConversation` (**E-04,I-01**).

## Provider resources

- Per-number routing migration (**B-05**): feature flag + registry; rollback restores previous authority (**J-03**).
- EL legacy service retirement after adapter parity (**B-02**).

## Data

- Usage ledger continuity for Billing reconciliation (**D-04**).
- **DEFERRAL-02** mandatory before **J-02** production migration.

## Rollback

| Action | Reversible? |
|--------|-------------|
| Flag disable kill switch | Yes (**G-02**) |
| Routing cutover | Yes per runbook (**B-05**) |
| Schema migration prod | Backup + DSRG script (**J-02**) — **OWNER** |
| Stripe price publish | Billing rollback procedure (**D-05**) |

No migration execution authorized in plan preparation operation.