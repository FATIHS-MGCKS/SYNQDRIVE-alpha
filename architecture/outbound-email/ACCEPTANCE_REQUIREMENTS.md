# EMI — Acceptance Requirements (target)

## Global (both surfaces)

- 9 locales: `de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it`  
- WCAG-aligned patterns per FEUX  
- Real API connectivity — no mock-only controls in production paths  
- Tenant isolation tests  
- Audit on privileged mutations  
- No secret exposure in network traces from admin UIs

## Master Admin EMC matrix

| ID | Requirement | Evidence type |
|----|-------------|---------------|
| MA-01 | Route remains Integrations → Email | Playwright navigation |
| MA-02 | All EMC sections render with loading/empty/error | Component + E2E |
| MA-03 | Platform settings save round-trip | API integration |
| MA-04 | Cross-org domain list read-only for Master | RBAC test |
| MA-05 | No credential fields in DOM | Security scan / test |
| MA-06 | Billing actions deep-link only | No duplicate SKU editor |
| MA-07 | Webhook diagnostics show real states | Staging integration |
| MA-08 | i18n key coverage | `npm run i18n:check` |

## Organization Communication Center matrix

| ID | Requirement | Evidence type |
|----|-------------|---------------|
| OA-01 | Canonical route CC → Channels → Email | Playwright |
| OA-02 | Parity with former `email-versand` features | Parity checklist |
| OA-03 | `email-versand` tab hidden/redirect when flag on | E2E |
| OA-04 | Domain register/verify/activate E2E | Staging + provider sandbox |
| OA-05 | Fail-closed send surfaces error in UI | Integration |
| OA-06 | Entitlement gate blocks custom domain without add-on | Contract test |
| OA-07 | Usage/quota display matches internal counter | Integration |
| OA-08 | Signature edit writes `signatureHtml` only | API test |
| OA-09 | Delivery history matches `OutboundEmail` | Integration |

## Retire Email Settings — mandatory evidence

- OA-02 + OA-03 green on same release branch  
- Documented rollback flag tested once

## Backend / contract tests

- Dispatch idempotency  
- CUSTOM_DOMAIN fail-closed (no fallback)  
- Global domain uniqueness rejection  
- IAM invite/reset on outbound ledger  
- Suppression blocks retry  
- Quota reserve under concurrency