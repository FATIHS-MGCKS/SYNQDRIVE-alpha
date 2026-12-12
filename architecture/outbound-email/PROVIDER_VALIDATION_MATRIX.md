# EMI — Provider Validation Matrix (future — no P1 mutations)

**P1:** Documentation only. **No** live sends, subscription changes, or secret rotation unless Owner arms OPERATION with `PROVIDER_MUTATION_AUTHORIZED=YES`.

## Capability tiers

| Tier | Meaning |
|------|---------|
| **V-DOC** | Resend public documentation + P0 MCP reconciliation |
| **V-ACCOUNT** | Observed on SynqDrive Resend account (P0: Free, 3 domains, 100/day) |
| **V-TEST** | Future controlled test (Owner-approved operation) |
| **V-NA** | Not available / not exposed on current plan |

## Matrix

| Scenario | Tier | EMI requirement |
|----------|------|-----------------|
| Platform sender delivery | V-TEST required | OD-001 IAM + billing |
| Customer-owned domain register | V-TEST | OD-003 |
| DNS verify flow | V-TEST | Domain lifecycle |
| Sender + Reply-To headers | V-TEST | OD-002 |
| Successful inbox delivery | V-TEST | Acceptance |
| Provider rejection (invalid from) | V-TEST | Fail-closed UX |
| Domain delete / revoke | V-TEST | Lifecycle |
| Quota at account limit | V-ACCOUNT + V-TEST | OD-006 |
| Webhook delivery + signature | V-TEST | OD-007 |
| Tenant isolation on provider | V-TEST | OD-003 |
| Marketing send via API | V-DOC | **Out of scope** OD-010 |
| Per-org Resend subaccounts | V-NA today | Not required OD-009 |

## Free plan constraints (V-ACCOUNT)

- 100 emails/day, 3,000/month, 3 domains — document as hard reconciliation inputs.  
- Provider upgrade: **Owner approval only**.

## Shared account risk

Single API key = shared reputation across all tenants — document; mitigation via suppression + quotas, not mandatory subaccount in P2.