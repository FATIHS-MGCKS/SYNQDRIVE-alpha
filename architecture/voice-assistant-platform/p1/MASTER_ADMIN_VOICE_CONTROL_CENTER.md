# VAI P1 — Master Admin Voice Infrastructure Control Center (target UX)

**Status:** Target architecture only — **no frontend implementation** in P1.  
**P0 finding:** VAI-F-P1-006 — Owner rejects current debug-table experience.

## Design intent

Enterprise **Voice Infrastructure Control Center** (nicht nur Einstellungsformulare): kohärente Informationsarchitektur, Diagnose, Commercial Control über **kanonisches Pricebook** (OR-VAI-CR-03), keine Roh-Secrets.

## Navigation (current → target)

| Current (P0) | Target (proposal) |
|--------------|-------------------|
| Master → Platform integrations → Voice (collapsed) | Master → **Voice Infrastructure** (top-level L2) |
| Single `VoiceAssistantAdminView` 8 sections | **Hub** + dedizierte Unterbereiche |
| Hardcoded DE strings | `master.voice.*` 9-locale (ODC-VAI-008) |

## Proposed IA (tabs / routes)

1. **Übersicht** — provider health, incidents, drift, action queue  
2. **Provider** — Twilio + ElevenLabs connectivity, capabilities, webhook status (read-only secrets)  
3. **Telefonie** — Nummerninventar, Zuweisungen, Routing, regulatorischer Status  
4. **Agenten & Vorlagen** — globale Templates, Versionen, Org-Overrides (read/publish)  
5. **Organisationen** — Voice-Status, Trial, Entitlement, Onboarding-Fortschritt  
6. **Commercial** — Pricebook-gebundene Voice-Preise, Margen-Schätzung (kein eigenes Pricing-SSOT)  
7. **Diagnose & Tests** — Verbindungstests, Webhook-Trace, Simulation (autorisiert, spend-capped)  

Query contract: extend `voiceSection` enum — `overview | providers | telephony | agents | orgs | commercial | diagnostics`.

## Wireframes (low-fi)

```
┌─────────────────────────────────────────────────────────────┐
│ Voice Infrastructure          [Provider: ●Twilio ○EL]      │
├──────────┬──────────────────────────────────────────────────┤
│ Übersicht │ KPI: Active orgs | Open incidents | Spend (est) │
│ Provider  │ ┌─────────────┐ ┌─────────────┐                 │
│ Telefonie │ │ Twilio OK   │ │ ElevenLabs  │                 │
│ Agenten   │ │ latency 120ms│ │ agents 42  │                 │
│ Orgs      │ └─────────────┘ └─────────────┘                 │
│ Commercial│ [Configure via Pricebook →] (link, not copy)   │
│ Diagnose  │ Recent provisioning failures (table)           │
└──────────┴──────────────────────────────────────────────────┘
```

**Mobile:** stacked nav drawer; KPI cards 1-column; tables → card list pattern (FEUX L3).

## Permissions

| Action | Role | MFA step-up |
|--------|------|-------------|
| View health | MASTER_ADMIN | no |
| Rotate platform credential ref | MASTER_ADMIN privileged | **yes** (`VoiceSecureActionDialog` pattern) |
| Suspend org voice | MASTER_ADMIN | yes |
| Edit Pricebook voice SKU | MASTER_ADMIN + Billing permission | per Billing authority |

## Acceptance criteria (per hub)

- AC-MA-01: No secret values rendered; only fingerprint + last-rotated.  
- AC-MA-02: Provider outage surfaces actionable runbook link.  
- AC-MA-03: Commercial tab edits route to Pricebook module (cross-link), not duplicate price storage.  

**Evidence:** DEFERRAL-06 — live screenshot pack before final UX sign-off.