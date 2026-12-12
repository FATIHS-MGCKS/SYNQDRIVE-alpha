# VAI P1 — Organization Voice (Owner-approved target)

**Binding:** ODC-VAI-COM-07 (**B++** Communication Center first), ODC-VAI-002 (**E** self-service), ODC-VAI-COM-01 (**D+**), ODC-VAI-008 (**B+**).

Org-facing experience — **no** platform credentials; **Communication Center** is the **primary entry** (not a parallel Voice app).

## Primary navigation contract (discovered + target)

**Implemented URL model (repository evidence):** Rental app `view=communication-center` with:

- `communicationTab` — inbox | channels | settings | …
- `communicationChannels` — `overview` | `whatsapp` | **`voice`** | `sms` | `email`
- `communicationVoiceIntent` — `overview` | `settings` | `builder` | `telephony` | `test` | …
- `communicationVoiceWizardStep` — wizard steps (e.g. tests)

**Target primary path:**

`Organization → Communication Center → Channels → Voice AI Assistant`

Before entitlement: channel landing shows add-on availability, features, **canonical package conditions** from Pricebook/Billing (EUR **0.00** initial regular package per Owner), usage/trial limits, and **„Voice-Paket aktivieren“**.

## Activation flows

### Regular free package (EUR 0.00)

1. CC → Voice channel → pre-activation panel  
2. **Integrated Add-on booking dialog** — reuse canonical Billing components/APIs (no second store)  
3. Confirm free booking → server-verified **`addon.voice_agent`** entitlement  
4. **Voice Onboarding Wizard** (resumable, idempotent)

**Do not** collect payment method when canonical free-booking rules do not require it.

### Paid package (future)

1. Same CC entry + dialog  
2. Canonical **Billing / Stripe Checkout**  
3. **Server-verified** subscription success (never client-only)  
4. Return URL → Voice Onboarding Wizard

### Configurable limited trial (COM-01 D+)

Distinct from regular EUR 0 add-on: trial eligibility (COM-02), allowances from Pricebook (COM-03), provider budget caps (COM-04). **No business writes** on trial-only access without canonical entitlement (ODC-VAI-003).

## Onboarding wizard (target steps)

1. Business identity  
2. Language & voice (multilingual per ODC-VAI-008)  
3. Business hours  
4. Agent behavior & instructions  
5. Routing & human fallback  
6. Telephone number selection / provisioning  
7. Permitted business tools (within Master policy)  
8. Privacy & recording (default off per ODC-VAI-006)  
9. Configuration validation  
10. Authorized simulation or PSTN test (spend-capped)  
11. Operational activation after gates  

Reuse/refactor existing wizard ops (`voice-wizard.ops.ts`) — **REFACTOR**, not greenfield.

## Activated org experience (CC-integrated)

- Voice overview (channel hub)  
- Conversation/call history via **canonical CC inbox** — **no duplicate inbox**  
- Agent configuration, numbers, routing, business tools  
- Test Center  
- Usage & quotas (Billing + ledger projections)  
- Package management (Billing dialog patterns)  
- Privacy & settings  

## Lifecycle

Self-service: book, upgrade/downgrade, cancel, reactivate (COM-08); retain configuration/numbers where package, budget, retention, and provider contracts allow; Billing-area booking with return to CC; **no** silent free→paid conversion.

## Roles

| Role | Capabilities |
|------|----------------|
| ORG_ADMIN | Book add-on, full voice config |
| DISPATCHER | CC voice context, limited settings |
| WORKER | CC operational voice context |

## i18n (ODC-VAI-008)

Nine locales for org/admin/onboarding/errors; conversation language defaults and allowed set org-configurable; provider language limits documented when verified — no hardcoded capability SSOT.

## Reuse pattern

Activation pattern documented for future **Email** and **WhatsApp** channels (EMI/WBI) — **do not implement** those workstreams under VAI.

## Acceptance (target)

- AC-ORG-01: CC voice channel is only primary discovery path for add-on  
- AC-ORG-02: Booking dialog uses same API as Billing module integration tests  
- AC-ORG-03: Free EUR 0 flow activates entitlement without spurious Stripe session  
- AC-ORG-04: Nine-locale Playwright for wizard + channel landing  