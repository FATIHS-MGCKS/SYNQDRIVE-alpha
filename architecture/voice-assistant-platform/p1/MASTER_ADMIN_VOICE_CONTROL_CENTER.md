# VAI P1 — Master Admin Voice Infrastructure Control Center (Owner-approved target)

**Status:** Owner-approved target (**ODC-VAI-004 B+**) — **no frontend implementation** authorized.  
**P0 finding:** VAI-F-P1-006 — Owner rejects current debug-table experience.

## Design intent

Enterprise **Voice Infrastructure Control Center** (nicht nur Einstellungsformulare): kohärente Informationsarchitektur, Diagnose, Commercial Control über **kanonisches Pricebook** (OR-VAI-CR-03), keine Roh-Secrets.

## Navigation (current → target)

| Current (P0) | Target (proposal) |
|--------------|-------------------|
| Master → Platform integrations → Voice (collapsed) | Master → **Voice Infrastructure** (top-level L2) |
| Single `VoiceAssistantAdminView` 8 sections | **Hub** + dedizierte Unterbereiche |
| Hardcoded DE strings | `master.voice.*` 9-locale (ODC-VAI-008) |

## Owner-required functional areas (B+)

1. **Overview & infrastructure health**  
2. **Provider connections & credentials** (no raw secrets; MFA step-up)  
3. **Twilio telephony & telephone numbers**  
4. **ElevenLabs agents & templates**  
5. **Organizations & provisioning** (automated self-service observability — not per-org manual gate)  
6. **Commercial configuration** — dual entry with canonical **Billing/Pricebook** (COM-11 C+)  
7. **Usage, budgets & financial analytics** (COM-04, COM-12)  
8. **Diagnostics & Test Center** (authorized, billing/spend classified)  
9. **Security, protection & privacy policies** (COM-13 C+; retention ODC-VAI-006)  
10. **Operational settings & audit visibility**  

## Proposed IA (tabs / routes)

Maps to areas above — consolidated **7+** navigational tabs (security/privacy may be sub-hub or tabs per FEUX review):

1. **Übersicht** · 2. **Provider** · 3. **Telefonie** · 4. **Agenten & Vorlagen** · 5. **Organisationen** · 6. **Commercial & Finanzen** (Pricebook link + analytics) · 7. **Sicherheit & Schutz** · 8. **Diagnose**  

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