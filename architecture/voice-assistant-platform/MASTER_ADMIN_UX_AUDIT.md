# Voice Assistant Platform — Master Admin UX audit (P0)

**Visual capture:** P0 did not run a live Master Admin browser session on production (no operator session). Assessment is **code-based**. Local Playwright `voice-control-plane-flow.spec.ts` is **mocked**.

## Entry & navigation

- View: `voice-assistant` via `frontend/src/master/App.tsx`
- Sidebar: **nested under Platform integrations** (`master-nav.config.ts`) — discoverability concern (F-P3-002)
- URL: `voiceSection`, `voiceOrgId` deep links (`voice-control-plane-navigation.ts`)

## Information architecture (8 tabs)

1. Platform health metrics  
2. Organizations table → workspace drawer  
3. Provisioning jobs  
4. Phone numbers (global)  
5. Deployments (thin)  
6. Webhooks + replay  
7. Usage/billing (20 org cap)  
8. Audit events  

## Owner product position (recorded)

The Owner has explicitly judged the current Master Admin Voice configuration experience **insufficient** for professional operations (raw technical fields, weak workflows). This is a **confirmed product requirement** for a future Voice Infrastructure Control Center (`ODC-VAI-004`, `OR-VAI-CR-03`) — **not** satisfied by P0 audit documentation alone.

## UX verdict (code-based review)

| Criteria | Rating | Notes |
|----------|--------|-------|
| Professional admin workflows | **Weak** | Table-first, enum chips, mono IDs |
| Credential management | **Partial** | Masked refs; reconnect in drawer |
| Connection validation | **Partial** | Platform status cards |
| Diagnostics | **Moderate** | Webhooks, queues, DLQ |
| Test call | **Not in Master** | Org-side `VoiceTestCenter` |
| i18n (9 locales) | **Fail** | Hardcoded German + English title |
| Design system | **Moderate** | Uses shared table/empty/error patterns |
| Mobile | **Not audited** | Desktop-first tables |

## Feasibility: Enterprise Voice Infrastructure Control Center

**Feasible** on existing `admin/controlPlane.*` APIs — requires **product design** (ODC-VAI-004), not new backend modules. P0 recommends P1 UX workstream with FEUX authority reads.

## Organization admin (summary)

Canonical org UX under **Communication Center** + embedded `VoiceAssistantView` (wizard, 4-tab ops). **Stronger** workflow than Master Admin; still **de/en-only** for `voice.*` keys. CC voice channel provides thin landing + deep links.

See `END_TO_END_FLOW_AUDIT.md` for org flows; duplicate-state issue F-P2-005.