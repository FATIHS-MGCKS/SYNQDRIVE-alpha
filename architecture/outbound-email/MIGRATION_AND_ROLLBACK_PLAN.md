# EMI — Migration and rollback plan

## Schema migrations

| Migration | Phase | Forward | Rollback |
|-----------|-------|---------|----------|
| Global domain claim table / unique domain string | P4-S1 | Add constraint + backfill dedupe script | Drop constraint only if no production domains registered (pre-cert); else forward-fix |
| Outbound ledger columns (states, idempotency keys) | P3-S4 | Nullable → backfill → NOT NULL | Feature-flag read old state enum if needed (one release) |
| Suppression generalization | P5-S5 | Extend table / enum | Keep billing rows; dual-read one release |
| Usage / quota counters | P6-S3 | New tables | Disable quota enforcement flag `EMI_QUOTA_ENFORCE` (technical A) |

**Database safety:** all migrations via Prisma on phase branches; P8 requires backup/restore drill documentation (no production mutation in P2).

## Signature authority migration

| Stage | Reader | Writer | Rule |
|-------|--------|--------|------|
| **M0** (current) | Legacy `Organization.emailSignature` in rental tab | Same | Baseline |
| **M1** P7-S5 | Prefer `OrgEmailSettings.signatureHtml`; fallback legacy | **Only** `signatureHtml` | On read conflict: canonical wins; log metric |
| **M2** P7-S5 | Canonical only | Canonical only | Idempotent backfill job org-by-org |
| **M3** P8 | Canonical only | Canonical only | Legacy field read-only deprecated |
| **M4** post-cert | Remove legacy UI path | — | Field retirement separate migration |

Rollback: flag `ORG_EMAIL_CC_CANONICAL=false` restores legacy tab route; writers still canonical if M1+ enabled — **disable writer flag** `EMI_SIGNATURE_CANONICAL_WRITE_ONLY` (name in parameter register).

## UI consolidation migration

| Step | Action | Rollback |
|------|--------|----------|
| 1 | Ship CC Email channel parity (P7-S4) | Hide channel nav item |
| 2 | Enable deep-link redirect `email-versand` → CC (P7-S6) | Remove redirect map |
| 3 | Feature flag `ORG_EMAIL_CC_CANONICAL=true` default off → staged tenants | Flag false |
| 4 | Remove duplicate menu entry | Restore nav entry from git revert |

## IAM migration rollback

If invite delivery regression: **fail-closed** revert dispatch binding only with Coordinator + IAM admission; do not re-enable false-complete outbox (OD-004).

## Provider / data reconciliation rollback

Reconciliation jobs (P4-S5): read-only repair default; destructive repair requires Owner ops ticket. Rollback = disable job cron flag.