# Voice Assistant Platform — billing & entitlement audit (P0)

**Rule:** Do not introduce parallel billing; map existing authorities.

## Commercial authorities

| Concern | Canonical authority today | Evidence |
|---------|---------------------------|----------|
| Platform product addon SKU | `billing` module — `VOICE_AGENT` → `addon.voice_agent` | `entitlement-resolver.service.ts` |
| Voice minute plans & ledger | `voice-billing` module | `VOICE_AI_PLANS_ENTITLEMENTS_USAGE_LEDGER_2026-07-17.md` |
| Stripe subscription invoices | Platform billing / Stripe integration | Org invoices UI — **not** voice-minute specific |
| Master margin / org voice billing read | `VoiceBillingAdminController` | Master control plane usage tab |
| Protection budgets | `voice-protection` | Separate from Stripe |

## Entitlement enforcement gap

| Layer | Enforces `addon.voice_agent`? |
|-------|-------------------------------|
| Platform resolver (catalog) | **YES** (mapping exists) |
| `VoiceAssistantController` | **NO** — RBAC only |
| MCP gateway | Feature flag only |
| Master admin | Role `MASTER_ADMIN` |

**Finding:** VAI-F-P1-001 · **Owner candidate:** ODC-VAI-003

## Usage metering

| Event | Source | Dedup |
|-------|--------|-------|
| Call minutes | Webhook processing → `VoiceUsageEvent` | `voice-billing.spec.ts` |
| Failed/abandoned calls | Lifecycle + protection | Partially documented in ADR |
| Overage | Plan catalog + enforcement services | **IMPLEMENTED_UNVERIFIED** |

## Cross-workstream (Billing & Pricebook)

| Edge | Notes |
|------|-------|
| Voice workstream **must not** edit pricebook contracts without Billing WS | P0 respected |
| Historical assumption: voice billed via addon + minutes | **Revalidate** before production |

## Stripe

Voice-specific Stripe products **not fully traced** in P0 — classify **UNKNOWN** for production mapping.