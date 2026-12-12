# EMI — Security & Privacy Contract (target)

Extends P0 `SECURITY_AND_COMPLIANCE_AUDIT.md` with Owner binding.

## Tenant isolation

- All org email APIs scoped by `organizationId` from auth context — no cross-tenant domain or suppression reads.  
- Master EMC cross-tenant views require Master role + audit.

## Domain impersonation

- Global domain claim prevents org B from verifying org A's domain.  
- DNS verification required before `CUSTOM_DOMAIN` sends.

## RBAC / MFA

- Reuse existing org admin and master admin guards; privileged suppression removal and Master EMC mutations require documented step-up where platform policy mandates.

## Credentials (OD-009)

- `RESEND_API_KEY` server-only; not in logs, not in client bundles, not in API responses.  
- **Residual risk:** shared full-access key — documented; future key split optional.

## Webhooks

- Svix signature verification; reject replayed `svix-id`; constant-time secret compare.

## IAM tokens (OD-001)

- Invites/resets: tokens only in email body URL, not in `OutboundEmail` searchable fields; short TTL.

## Payload privacy

- Minimize PII in activity logs; attachment storage per existing document retention policies.

## Retention / deletion

- Align `OutboundEmail` retention with GDPR export/delete workflows (org offboarding backlog).  
- Provider DPA: Resend as processor — no legal certification claim in this doc.

## Classification (OD-010)

- Enforce producer registry — reject marketing-class messages at dispatch port.

## Suspension

- Org send suspension on complaint thresholds; independent from platform/IAM pool.