# VAI P2 — UX implementation plan (Master + Organization)

**MASTER_ADMIN_UX_PLAN_COMPLETE=YES** · **COMMUNICATION_CENTER_UX_PLAN_COMPLETE=YES** · **SELF_SERVICE_ONBOARDING_PLAN_COMPLETE=YES**

## Master Admin (ODC-VAI-004 B+)

- **Routes:** extend `frontend/src/master/` — Voice Infrastructure section per `p1/MASTER_ADMIN_VOICE_CONTROL_CENTER.md`.
- **Reuse:** `components/ui`, FEUX L0–L4, existing `VoiceAssistantAdminView` incrementally replaced/refactored (**C-01..C-04**).
- **States:** loading, empty, degraded, permission-denied, MFA-gated secrets (**C-02**).
- **i18n:** `master.voice.*` keys all 9 locales (**ODC-VAI-008**).

### DEFERRAL-06 — baseline vs target (mandatory P1 contract)

| Scope | Subphases | Evidence gate |
|-------|-----------|---------------|
| **Affected Master Voice redesign implementation** | **C-01, C-02, C-04** | **Entry:** **DEFERRAL-06 baseline** — RO-VAI-05 **authorized staging** screenshot pack (sanitized); **not** satisfied by repository-only or Figma-only analysis |
| **Pricebook dual-entry (no full IA redesign)** | **C-03** | **D-01** design lock; may proceed when Billing contracts stable — not a substitute for baseline on **C-01..C-02** |
| **Target UX acceptance** | **C-05** | RO-VAI-05 + Playwright + sanitized **target** screenshots; baseline pack is **not** completion proof |

**Evidence:** Playwright `e2e/voice-control-plane-flow.spec.ts` expanded (**C-05**).

## Organization — Communication Center first (ODC-VAI-COM-07 B++)

**Canonical entry:** Organization → Communication Center → Channels → Voice AI Assistant (`E-01`).

| State | UX |
|-------|-----|
| Inactive add-on | Description, package conditions, price display (from Pricebook), trial info, **Voice-Paket aktivieren** |
| Free activation | CC → billing dialog → free booking → entitlement → onboarding wizard (**E-02** free path, **E-03**) |
| Paid activation | CC → canonical Checkout → return to wizard (**E-02** paid — blocked until **D-05** + **DEFERRAL-05**) |
| Active | Overview, calls/history (CC projection), config, numbers, tools, test center, usage, package, privacy (**E-04**) |

**Non-goals:** Independent add-on store; duplicate inbox; standalone legacy `ai-voice-assistant` route remains redirect-only.

## Onboarding wizard (resumable)

Steps per Owner COM-07: business identity, languages, voice, hours, instructions, tools, routing, fallback, numbers, privacy, validation, test call, activation — persisted server-side; 9-locale copy (**E-03**).

## Design authority

Registered FEUX + implemented tokens; Figma reference only on approved redesign tasks.