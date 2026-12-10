# P4-PR3 — Safe draft DELETE HTTP enablement

**Date:** 2026-12-10  
**Authority:** P3 commercial reference integrity + P4 assignment prerequisites

## CHANGE

- `PricebookSafeDeleteRuntimeAttestationService` — fail-closed `onModuleInit` checks for guard-reference table, delete/release triggers, and RESTRICT FK on `billing_subscriptions.price_version_id`.
- `DELETE /admin/billing/price-versions/:versionId` — `MASTER_ADMIN` only; gated on attestation (`PRICE_VERSION_DELETE_NOT_ENABLED` when not attested).
- Contract + IAM HTTP coverage; P3 delete-admission contract updated for P4 HTTP path.

## Validation

- `pricebook-p4-safe-delete-enable.contract`
- `pricebook-p2-iam-mfa.http-security` DELETE leg