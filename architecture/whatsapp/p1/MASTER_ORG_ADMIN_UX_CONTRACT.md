# WBI P1 — Master, Org Admin & Communication Center Operator UX Contract

| Field | Value |
|-------|-------|
| **Workstream** | WBI-P1 target architecture (documentation only) |
| **Owner decisions** | OD-WBI-005 (CC canonical), OD-WBI-004 (manual-first automation UX) |
| **Implementation** | **NOT AUTHORIZED** by this document |
| **FEUX binding** | Registered architecture + tokens — not unconditional Figma SSOT |

## 1. Purpose

Define where WhatsApp appears in the product for **Master Admin**, **Organization Admin**, and **Communication Center operators**, and how localization keys are governed — with **one operational inbox** (Communication Center).

**P0 finding:** **WBI-P0-026** (hardcoded EN, orphaned `whatsapp.*` keys); **WBI-P0-018** (platform simulate copy vs behavior).

## 2. FEUX authority references (mandatory for UI work)

Before frontend changes, agents must read:

1. [`architecture/frontend-ui-ux/governance/CANONICAL_AUTHORITY_MAP.md`](../../frontend-ui-ux/governance/CANONICAL_AUTHORITY_MAP.md)
2. [`architecture/frontend-ui-ux/AGENT_CONTRACT.md`](../../frontend-ui-ux/AGENT_CONTRACT.md)
3. [`architecture/frontend-ui-ux/design-system/SHARED_DESIGN_SYSTEM.md`](../../frontend-ui-ux/design-system/SHARED_DESIGN_SYSTEM.md)
4. [`architecture/frontend-ui-ux/governance/NAVIGATION_URL_CONTRACT.md`](../../frontend-ui-ux/governance/NAVIGATION_URL_CONTRACT.md)
5. Rental product: [`architecture/frontend-ui-ux/products/rental/AGENT_CONTRACT.md`](../../frontend-ui-ux/products/rental/AGENT_CONTRACT.md), [`CURRENT_STATE.md`](../../frontend-ui-ux/products/rental/CURRENT_STATE.md)
6. Master Admin product authority under `architecture/frontend-ui-ux/products/master-admin/` (platform integrations surfaces)

**UX-007:** Legacy view id `whatsapp-business` is **URL-only redirect** to Communication Center — not an active `RentalCurrentView`.

## 3. Surface map

| Actor | Surface | Purpose | WhatsApp scope |
|-------|---------|---------|----------------|
| **Master Admin** | Platform integrations directory (`platform-integrations.service.ts` → drilldown) | Fleet-wide integration health, simulate flags | Read-only aggregate: connected org count, token/simulate state — **not** tenant message content |
| **Org Admin** | CC **Channels** + **Settings** embedded panels | Connect, readiness, templates, automation policy | `frontend/src/rental/components/whatsapp/*` — **configuration & KPIs only** |
| **CC Operator** | Communication Center **Inbox** / conversation thread | Reply, attachments, quick actions, handoffs | `frontend/src/rental/components/communication-center/*` — **only** operational messaging UI |
| **Org Admin** | Billing / add-ons | Purchase `WHATSAPP` addon | Billing UI — entitlement source, not WBI duplicate |

### 3.1 No second inbox (binding)

- **Forbidden:** A standalone WhatsApp operational inbox route or nav tab that duplicates CC thread list / reply composer.
- **Allowed:** Deep links from CC Channels into setup wizard or template manager; legacy URL redirect preserves bookmarks only.
- **Remove / repoint:** `whatsapp.nav.inbox` and related copy that implies a separate inbox (**WBI-P0-026**).

Operational APIs:

- **Canonical:** Communication Center backend (`backend/src/modules/communication/`).
- **Deprecated:** `WhatsAppLegacyHttpCompatibilityService` routes marked `DEPRECATED_COMPATIBILITY_HTTP` on `whatsapp.controller.ts`.

### 3.2 Master Admin simulate semantics (target clarity)

**P0-018:** Platform integration card may imply simulate blocks all sends; implementation primarily gates `simulateIncoming`.

**P1 UX contract:**

| Control | Master scope | Effect copy must state |
|---------|--------------|------------------------|
| Global WhatsApp simulate | Platform env / integration flag | Which paths blocked (inbound simulation vs outbound) |
| Org kill switch | Workflow rollout (`killSwitchWhatsapp`) | Workflow automated sends only vs human CC replies |

## 4. Navigation & URL parameters

Per [`NAVIGATION_URL_CONTRACT.md`](../../frontend-ui-ux/governance/NAVIGATION_URL_CONTRACT.md):

- Canonical entry: Communication Center views with `communicationWhatsAppSubview` (and related params) for channels/settings intent — not resurrecting `view=whatsapp-business` as primary nav.

## 5. Internationalization (9 locales)

**Official locales:** `de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it` — registry `frontend/src/i18n/locales.ts`.

### 5.1 Key namespaces

| Namespace | Use |
|-----------|-----|
| `communication.*` | CC inbox, channels shell, cross-channel strings (preferred for operator UX) |
| `whatsapp.*` | Channel-specific setup, templates, readiness, wizard — **not** inbox thread chrome |

**P0 state:** Rich `whatsapp.*` dictionaries exist for **de/en** but are largely **orphaned** in UI; seven locales lack parity (**WBI-P0-026**).

### 5.2 P1 localization policy

1. **New or changed user-visible copy** → keys in **all 9 locales** before merge (no English-only features).
2. **No** `...en` spread inheritance to fake completeness.
3. Prefer **semantic stable keys**; migrate hardcoded strings in `WhatsAppKpiCards`, `WhatsAppSetupWizard`, `WhatsAppBusinessSettings` to i18n.
4. Operator inbox strings **must** use `communication.*` unless WhatsApp-specific semantics require `whatsapp.*` (then still 9 locales).
5. Italian and Turkish are **required** official locales.

### 5.3 Completion reporting (agents)

When touching copy: state keys added/changed, locales updated, remaining debt.

## 6. Automation & “AI” labeling (OD-WBI-004)

- Default `aiMode` presentation: **manual / suggest-only**; no UX implying autonomous LLM replies.
- Rename path for `WhatsAppAi*` features is **design-time** — UI must not brand rule-based flows as “Mistral” or generic “AI” without capability truth.
- CC **AI Activity** tab remains audit surface ([`communication-center` C11.5 evidence](../../frontend-ui-ux/)) — not a second inbox.

## 7. Accessibility & design system

- Reuse `components/ui` and L0–L4 surface semantics per `SHARED_DESIGN_SYSTEM.md`.
- Embed panels must match CC shell light/dark and responsive breakpoints.

## 8. Traceability

| Item | Reference |
|------|-----------|
| Findings | WBI-P0-026, WBI-P0-018, WBI-P0-022 |
| WBI current FEUX | [`../CURRENT_STATE.md`](../CURRENT_STATE.md) §8 |
| UX-007 evidence | [`architecture/frontend-ui-ux/products/rental/evidence/UX007_LEGACY_COMMUNICATION_VIEWS_2026-11-23.md`](../../frontend-ui-ux/products/rental/evidence/UX007_LEGACY_COMMUNICATION_VIEWS_2026-11-23.md) |
| i18n rule | `.cursor/rules/i18n.mdc` |