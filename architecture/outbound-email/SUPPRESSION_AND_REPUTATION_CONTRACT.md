# EMI — Suppression & Reputation Contract (target)

Per **EMI-OD-007**.

## Scope

- **Org-scoped:** `(organizationId, normalizedEmail)` suppression with reason + timestamps  
- **Platform-scoped:** provider global suppressions mirrored read-only; platform reputation signals

## Categories

All `OutboundEmailSourceType` including future IAM types — not billing-only.

## Webhook ingestion

- Svix verification mandatory (production)  
- Replay protection via `svix-id` idempotency  
- Map hard vs soft bounce; complaints → immediate suppression + optional org send suspension

## Retries

- No retry to suppressed addresses  
- Revalidate suppression before each retry attempt (OD-004 alignment)

## Removal

- Master-only or audited org-admin workflow where policy allows; never bypass Resend global suppression

## Platform/IAM protection

Higher priority pool — org quota exhaustion must not block platform/IAM sends (OD-006 reserve).