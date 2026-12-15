# SUB-P2 — IAM, security, and localization plan

**Authority:** OD-CBE-P2-007 (granular financial IAM).  
**Primary PR:** SUB-P2-PR-015 (+ enforcement across PR-030, PR-041).

## IAM matrix (implementation)

| Action | Required slugs | MFA |
|--------|----------------|-----|
| View org billing | `billing:read` | No |
| Mutate discount | `billing:discount:write` | Yes |
| Activate / cancel contract | `billing:contract:write` | Yes |
| Free license grant | `billing:free-license:write` | Yes |
| Cross-org Master views | Master admin + org scope | Audit log |

Slug definitions remain **Users & Invites** authority — SUB enforces only.

## Security

- UR-006 cross-org: extend existing `resolveOrgScope` test coverage in PR-050/052.
- No secrets in frontend; Stripe customer IDs scoped per org.

## Localization

PR-046 adds/updates keys in all 9 product locales for tenant billing surfaces; legal strings unchanged.