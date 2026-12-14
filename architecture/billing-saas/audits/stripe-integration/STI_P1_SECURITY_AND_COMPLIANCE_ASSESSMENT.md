# STI P1 — Security and compliance assessment

**Verdict:** **PARTIAL** (engineering review only — **not** PCI/GDPR certification).

| Area | Assessment |
|------|------------|
| Tenant isolation | Org-scoped APIs use JWT + `resolveOrgScope`; webhook org resolution required for most events |
| Secret handling | Keys via env; webhook raw body for signature — standard pattern |
| PCI | Card data via Stripe Checkout/Portal — no raw PAN fields in reviewed tenant UI |
| MFA | Master billing mutations require elevated platform permissions per G-02 |
| Logging | No exhaustive redaction audit in P1 |
| Webhook auth | Signature verification present; livemode mismatch returns 500 (retry storm risk) |

**Responsible authority:** billing-saas module + platform IAM (Users & Invites).
