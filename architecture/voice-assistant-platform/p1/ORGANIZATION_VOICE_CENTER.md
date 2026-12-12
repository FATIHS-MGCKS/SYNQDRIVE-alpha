# VAI P1 — Organization Voice Center (target)

Org-facing experience: guided onboarding + ongoing admin — **no** platform credentials.

## Onboarding journey (13 steps — target)

1. Add-on entdecken (Catalog / Billing surface)  
2. Features & Konditionen (OR-VAI-CR-01/02)  
3. Berechtigter **kostenloser Test** starten (limits visible)  
4. Geschäftsidentität  
5. Sprache & Stimme  
6. Öffnungszeiten  
7. Agent-Verhalten (Prompt policy-bound)  
8. Routing & Fallback / Human handoff  
9. Nummer bereitstellen / zuweisen (wenn im Trial-Scope)  
10. Konfiguration validieren  
11. Autorisierter Test (Simulation oder PSTN per ODC)  
12. Paid Subscription (Stripe flow via Billing)  
13. Aktivierung abgeschlossen  

Maps to existing wizard ops (`voice-wizard.ops.ts`) — **REFACTOR** not replace.

## Roles

| Role | Capabilities |
|------|----------------|
| ORG_ADMIN | Full org voice config, subscribe |
| DISPATCHER | View conversations (CC), limited settings |
| WORKER | Use CC voice context; no provision |

## Surfaces

- **Primary:** Communication Center → Channels → Voice (canonical — X-02)  
- **Settings depth:** Voice Assistant settings tabs (builder, telephony, test center)  
- **No duplicate** full conversation list in voice module (C13)  

## i18n

Target: full `voice.*` for **9 locales** (remediates VAI-F-P1-007).

## Entitlement UX

Show: trial minutes remaining, spend cap proximity, suspension reason — fed from Billing + `voice-protection`, not invented local state.