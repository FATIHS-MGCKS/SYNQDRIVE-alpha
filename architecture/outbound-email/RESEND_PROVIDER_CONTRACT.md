# Resend Provider Contract Audit (P0)

**Audit date:** 2026-12-11  
**Sources:** [Resend docs](https://resend.com/docs), [account quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits), [pricing](https://resend.com/pricing), `llms-full.txt` snapshot (fetched 2026-12-11).  
**No provider API calls** and **no credential reads** in P0.

## Classification key

| Label | Meaning |
|-------|---------|
| **VERIFIED_DOC** | Stated in official Resend documentation (audit date) |
| **DOC_CLAIM** | Documentation claim not independently tested against SynqDrive account |
| **ACCOUNT_UNKNOWN** | Requires live dashboard/API; not done in P0 |
| **UNSUPPORTED_ASSUMPTION** | Not backed by docs or code |

## Plan limits (Free vs paid)

| Topic | VERIFIED_DOC (Free tier) | Higher tiers (DOC_CLAIM summary) |
|-------|--------------------------|----------------------------------|
| Transactional send quota | 100 emails/day, 3,000/month (UTC day); recipients in To/CC/BCC count separately | Pro/Scale/Enterprise higher — see pricing page |
| Marketing contacts | Up to 1,000 contacts/month | Scales with plan |
| Verified domains | **3 domains** | Pro: 10; Scale: 1,000; Enterprise: flexible |
| Inboxes | 3 | Plan-dependent |
| Webhook endpoints | **1 endpoint** (Free) | Pro: 5; Scale: 10; Enterprise: flexible |
| Rate limit | **10 requests/second per team** (all API keys share pool) | Increase via support request |

**Owner constraint honored:** P0 performed **no** subscription upgrade.

## Domains API (VERIFIED_DOC)

- Create domain, retrieve, verify (`POST /domains/:domain_id/verify` — async verification, `domain.updated` webhooks)
- DNS: DKIM, SPF (TXT/MX/CNAME per Resend-generated records); DMARC recommended post-verification
- **Domain claim:** Transfers domain into account as new DKIM keys; prior DNS not reusable — must retrieve domain and re-verify ([domain claim docs](https://resend.com/docs/dashboard/domains/claim))
- Subdomains are separate domain entries

**SynqDrive implication (INFERRED):** Shared team account + per-org `registerDomain` → **shared 3-domain Free cap** and **cross-customer domain namespace** at provider — see OD entries in `DECISION_REGISTER.md`.

## API keys (VERIFIED_DOC)

- Permissions: **full access** vs **sending-only**
- **Sending-only** keys may be restricted to a **specific domain**
- Domain management requires **full access** (documented in `OUTBOUND_EMAIL_2026-07-10.md` and API error messages in docs)
- List/update/delete keys via API

**SynqDrive:** Single `RESEND_API_KEY` in env — **ACCOUNT_UNKNOWN** whether sending-only or full access in production.

## Send API (VERIFIED_DOC)

- `POST /emails` with from, to, subject, html/text, attachments
- **Idempotency-Key** header: 1–256 chars, **expires after 24 hours** (docs); 409 on conflict
- SynqDrive: sets idempotency in `ResendEmailProvider` (code CONFIRMED)

## Webhooks (VERIFIED_DOC)

- Svix signatures: `svix-id`, `svix-timestamp`, `svix-signature`; secret `whsec_*`
- Email events include: sent, delivered, bounced, complained, opened, failed, etc.
- Domain events: created, updated, deleted

**SynqDrive:** Implements Svix verification when secret set; maps subset of types in `ResendWebhookService`.

## Suppression / reputation (DOC_CLAIM + partial code)

- Bounce/complaint handling documented at provider level
- SynqDrive: `BillingEmailSuppression` for billing emails only — rental/payment **no symmetric DB suppression** (CONFIRMED code)

## Multi-tenant SaaS (DOC_CLAIM / legal)

- Terms and AUP on resend.com govern acceptable use; transactional vs marketing classification **operator responsibility**
- GDPR/DPA: enterprise/legal pages on Resend site — **not legal-reviewed in P0**

## Gaps vs Owner target architecture

| Requirement | Provider support | SynqDrive |
|-------------|------------------|-----------|
| Central Resend, no per-org Resend accounts | Compatible (single team) | IMPLEMENTED |
| Many org custom domains | **Blocked on Free (3 domains)** without upgrade or multi-tenant strategy | PARTIAL |
| Per-org usage accounting | Provider usage APIs exist (DOC_CLAIM) | MISSING in app |
| Org-scoped API credentials | Domain-restricted sending keys possible | NOT IMPLEMENTED (shared key) |

## References

- https://resend.com/docs/knowledge-base/account-quotas-and-limits  
- https://resend.com/pricing  
- https://resend.com/docs/webhooks/introduction  
- https://resend.com/docs/api-reference/emails/send-email  
- https://resend.com/docs/api-reference/domains/create-domain  