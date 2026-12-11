# EMI — UI Consolidation & Migration Contract (P1)

**No implementation in P1** — binding contract for P2+.

## Organization Admin — duplication root cause

| Surface | Path | Role today |
|---------|------|------------|
| Communication Center Email | `CommunicationChannelEmailPane.tsx` | Read-only summary + link out |
| Email & Versand settings | `EmailVersandTab.tsx`, route `settings` + tab `email-versand` | Full CRUD for org email |

**Root cause:** Feature implementation landed on org Settings tab before Communication Center channel model; CC never absorbed write flows (P0 finding EMI-F-UX-001 class).

## Inventory (repository paths)

| Item | Location |
|------|----------|
| CC pane | `frontend/src/rental/components/communication-center/CommunicationChannelEmailPane.tsx` |
| Settings tab | `frontend/src/rental/components/settings/email/EmailVersandTab.tsx`, `SettingsView.tsx` tab `email-versand` |
| API client | `api.orgEmail.*` |
| i18n | `organization.settings.email*` + communication center keys |
| Tests | Playwright/org settings email tests |

## Signature authority resolution

**Canonical write field:** `OrgEmailSettings.signatureHtml` (org email settings API).  
**Legacy read fallback:** `Organization.emailSignature` used in `composeBodyHtml` chains (`booking-document-email.service.ts`, `payment-email-sender.service.ts`).

**Migration:**

1. On CC consolidation deploy, backfill `signatureHtml` from `emailSignature` where html empty and legacy non-empty.  
2. Keep read fallback one release.  
3. Stop writing `Organization.emailSignature` for new edits (UI writes only canonical).  
4. Document deprecation in Org module authority.

## Legacy routes & bookmarks

| Legacy | Target redirect |
|--------|-----------------|
| `/settings?tab=email-versand` (and variants) | Communication Center Email channel with query preserving org context |
| CC deep link to settings | In-channel panels |

Remove duplicate menu entries **after** Playwright parity suite green.

## Master Admin

Absorb `BillingResendTab` delivery/test flows into EMC **Delivery** section; keep Billing product management in Billing authority.

## Regression & rollback

- **Parity checklist** in `ACCEPTANCE_REQUIREMENTS.md`  
- Feature flag `ORG_EMAIL_CC_CANONICAL` default off until parity evidence  
- Rollback: flag off restores `email-versand` tab visibility

## Data preservation

No destructive migration; all `OrgEmailDomain`, `OrgEmailSettings` rows unchanged except intentional signature backfill.