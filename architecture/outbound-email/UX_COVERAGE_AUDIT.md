# EMI — UX Coverage Audit (P0)

**Reference target:** Master Admin canonical integrations blueprint (`docs/ui/master-admin-canonical-integrations-system-config-blueprint.md` §7.2) — unified **Email (Resend)** management center.

## Master Admin → Integrations → Email

| Area | Status | Notes |
|------|--------|-------|
| Navigation hub | **PARTIAL** | `platform-integrations` tabs; Resend row in directory |
| Platform sender config | **IMPLEMENTED** | `PlatformEmailSettingsSection` under settings → communication |
| Platform test send | **IMPLEMENTED** | `TestEmailDialog`; i18n **de-centric** hardcoded strings |
| Integration health | **PARTIAL** | Derived from env + billing failed count — not full delivery metrics |
| Webhook visibility | **PARTIAL** | Webhooks tab lists endpoints — no event drilldown |
| Delivery ops / DLQ | **MISSING** (wired) | `BillingResendTab` / `BillingOutboxTab` **not mounted** |
| Tenant domain summary | **MISSING** | No master view of org domains / verification |
| Usage / quota | **MISSING** | No Resend quota UI |
| Billing / entitlement | **MISSING** | No org email add-on visibility |
| Org email read-only | **MISSING** | No master org tab for email config |
| Mobile / a11y | **UNVERIFIED** | No manual test in P0 |
| Design system / 9 locales | **PARTIAL** / **MISSING** | Hub largely hardcoded German; not FEUX-complete |
| Orphan duplicate UI | **CONFLICTING** | `PlatformEmailSettingsPanel.tsx` unused |

## Organization experience

| Capability | Status |
|------------|--------|
| Enable email integration | **IMPLEMENTED** (default platform sender; no toggle) |
| Register sending domain | **IMPLEMENTED** |
| DNS instructions | **IMPLEMENTED** |
| Verify domain | **IMPLEMENTED** |
| Configure sender address (local part) | **IMPLEMENTED** |
| Configure reply address | **IMPLEMENTED** |
| Scoped test email | **IMPLEMENTED** |
| Activate org-specific routing | **IMPLEMENTED** (`CUSTOM_DOMAIN` + activate) |
| Template/branding customize | **PARTIAL** (HTML signature; no full template editor) |
| Delivery history | **PARTIAL** (list only; `getHistoryItem` API unused in UI) |
| Usage review | **MISSING** |
| Disable/remove domain | **IMPLEMENTED** (delete domain API) |
| Degraded provider/quota behavior | **UNVERIFIED** / **PARTIAL** (simulate mode; no user-facing quota messaging) |

## Rental communication center

| Area | Status |
|------|--------|
| Email channel card | **PARTIAL** — status + link to settings |
| Full EMI in comm center | **MISSING** by design (link-out pattern) |

## i18n debt (EMI-relevant)

- `email.*` keys: **de + en** only in core dictionaries
- `communication.channels.email*`: partial via `rental-legacy-gap.*`
- Master platform integrations: mostly non-i18n

See `architecture/internationalization/` for platform contract; EMI P1 must not ship new user-visible strings without 9-locale plan.