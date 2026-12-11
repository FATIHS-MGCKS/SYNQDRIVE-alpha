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

**Canonical (target write):** `OrgEmailSettings.signatureHtml`  
**Legacy (current dual-write/read):** `Organization.emailSignature`

### Verified consumers (repository)

| Role | Path | Behavior |
|------|------|----------|
| **Write (canonical)** | `outbound-email-domain.service.ts`, `update-org-email-settings.dto.ts` | Persists `signatureHtml` |
| **Write (legacy)** | `organizations.service.ts`, `update-tenant-organization-profile.dto.ts`, company profile UI | Persists `emailSignature` |
| **Read (email compose)** | `booking-document-email.service.ts`, `payment-email-sender.service.ts`, `invoice-document-email.service.ts` | `signatureHtml?.trim() \|\| emailSignature?.trim()` |
| **UI (org email)** | `EmailVersandTab.tsx` | Edits via org email API → `signatureHtml` |

### Conflict resolution (migration, P2 — not authorized here)

| Case | Resolution |
|------|------------|
| Only `signatureHtml` set | Use canonical (no change) |
| Only `emailSignature` set | **Backfill** `signatureHtml` from legacy (idempotent) |
| Both set, equal after trim | No-op backfill |
| Both set, differ | **Prefer `signatureHtml`** for send path already; backfill only when `signatureHtml` empty; if both non-empty and differ, emit org-level admin warning + audit event (no silent overwrite of canonical) |
| Empty both | No signature block |

**Dual-write retirement:** CC canonical UI stops writing `emailSignature`; org profile may keep company signature field until Organizations workstream maps or hides duplicate control (coordinate EMI + Organizations).

**Read fallback sunset:** One release minimum after backfill job; then remove legacy read only with parity tests green.

**Rollback:** Feature flag off — no backfill job; read path unchanged.

## Legacy routes & bookmarks

| Legacy | Target redirect |
|--------|-----------------|
| Settings tab `email-versand` (see `settingsTypes.ts`, `rental-app-navigation.ts`) | `view=communication-center` + `communicationChannel=email` (+ existing CC query params) |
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