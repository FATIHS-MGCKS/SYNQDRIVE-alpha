# EMI — Security & Compliance Audit (P0)

**Mode:** Analysis only — no remediation in P0.  
**Method:** Code review + architecture discovery (security subagent unavailable on empty diff).

## Findings summary

| ID | Severity | Title |
|----|----------|-------|
| EMI-SEC-001 | **HIGH** | Invite/password mail marks success without delivery |
| EMI-SEC-002 | **HIGH** | Dual mail stack bypasses outbound audit for IAM |
| EMI-SEC-003 | **MEDIUM** | CUSTOM_DOMAIN silent platform fallback |
| EMI-SEC-004 | **MEDIUM** | Shared Resend account domain namespace / quota |
| EMI-SEC-005 | **MEDIUM** | No global DB uniqueness on domain string |
| EMI-SEC-006 | **MEDIUM** | Billing-only bounce suppression |
| EMI-SEC-007 | **LOW** | Webhook verification skipped in non-production without secret |
| EMI-SEC-008 | **LOW** | Notification email body leaks i18n keys not rendered copy |
| EMI-SEC-009 | **INFO** | Shared API key — blast radius |
| EMI-SEC-010 | **INFO** | Rate limit per org in app; provider limit per team |

### EMI-SEC-001 — Invite delivery false success

- **Evidence:** `TransactionalMailService` returns `fallback: true`; `InviteEmailDeliveryService` completes outbox on `result.sent || result.fallback` (invite-email-delivery.service.ts:110-115)
- **Impact:** Operators believe invites sent; users never receive mail unless another channel used
- **Remediation (P1):** Route IAM mail through `EmailProviderRegistry` or fail closed when provider not configured

### EMI-SEC-002 — Split audit trail for authentication email

- **Evidence:** IAM path does not create `OutboundEmail` rows
- **Impact:** No unified delivery diagnostics, webhook correlation, or retention policy for auth email
- **Remediation:** Consolidate on outbound ledger + platform sender policy

### EMI-SEC-003 — Silent sender fallback

- **Evidence:** `OutboundEmailPolicyService` CUSTOM_DOMAIN without verified domain → platform from address (outbound-email-policy.service.ts:50-59)
- **Impact:** Customers may receive mail from SYNQDRIVE identity while org believes custom domain active — brand/phishing perception risk
- **Remediation:** Fail closed or explicit banner in UI; never send without user acknowledgment

### EMI-SEC-004 — Multi-tenant provider domain limits

- **Evidence:** All orgs use same `RESEND_API_KEY`; Free tier 3 domains (provider docs)
- **Impact:** Denial of service for domain onboarding; cross-org claim conflicts at Resend
- **Remediation:** Owner decision on plan upgrade, domain pooling, or subdomain strategy (see DECISION_REGISTER)

### EMI-SEC-005 — Duplicate domain rows across orgs

- **Evidence:** `@@unique([organizationId, domain])` only (schema.prisma)
- **Impact:** Two tenants can register same domain in DB; second Resend register may fail or claim
- **Remediation:** Global domain lock table or master approval workflow

### EMI-SEC-006 — Asymmetric suppression

- **Evidence:** `ResendWebhookService.handleBillingSuppression` only for `BILLING_EMAIL`
- **Impact:** Continued sends to bounced rental customer addresses
- **Remediation:** Generalize suppression or org-scoped block list

### EMI-SEC-007 — Dev webhook bypass

- **Evidence:** Missing secret skips verification outside production (resend-webhook.service.ts:36-38)
- **Impact:** Acceptable for dev; ensure production secret always set (DSRG)
- **Remediation:** Document + production preflight check

### EMI-SEC-008 — Notification content

- **Evidence:** Notification email channel uses translation keys in body (discovery subagent)
- **Impact:** Poor UX, possible internal key leakage to end users
- **Remediation:** Render localized templates before send

## Compliance notes (engineering targets only)

- **GDPR:** Outbound emails contain PII (addresses, names); retention/deletion for `outbound_emails` not mapped to IAM Data Retention authority (**UNKNOWN**)
- **ISO targets:** See `ENGINEERING_COMPLIANCE_STANDARD.md` — P0 did not certify controls
- **Resend DPA:** Operator must maintain vendor DPA — **not verified** in repo

## Tenant isolation controls (positive)

- `OrgScopingGuard` on org email controllers
- `OutboundEmail` queries scoped by `organizationId`
- Org domain mutations require `ORG_ADMIN` / `MASTER_ADMIN`
- Platform email mutations require `MASTER_ADMIN` (+ MFA on sensitive routes per billing patterns)
- Webhook updates resolve outbound row by provider message id — cross-tenant exposure **low** if mapping correct (not formally proven in P0)