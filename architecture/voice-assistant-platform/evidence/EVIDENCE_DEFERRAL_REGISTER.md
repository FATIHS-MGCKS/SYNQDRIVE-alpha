# Voice Assistant Platform — evidence deferral register

**Owner decision:** `VAI-OD-P0-DEFERRAL-01` — **APPROVED** 2026-12-12 (Option A: controlled evidence deferral).

**Verbatim Owner statement:**

> Ich genehmige Option A: kontrollierte Evidence Deferral für VAI P0. Alle Nachweispflichten und das Produktions-NO-GO bleiben bestehen.

Deferral **does not** waive obligations, close findings, or certify production. All items below remain **OPEN_DEFERRED** until closure criteria met.

---

## DEFERRAL-01 — Production Voice environment

| Field | Value |
|-------|-------|
| **Evidence area** | `production_voice_env` |
| **Related findings** | VAI-F-P0-002, VAI-F-P0-003, VAI-F-P0-004, VAI-F-P1-008 |
| **Why unavailable (P0)** | VPS `.env` read denied for `synqdrive-admin`; no production access in P0 |
| **Repo-level verification** | Partial — code defaults, `.env.example`, flag configs only |
| **Responsible phase** | P1 target architecture / master implementation plan (where feasibility depends on prod flags) |
| **Responsible authority** | Voice Assistant Platform + DSRG production baseline |
| **Required verification** | Sanitized production configuration inventory; deployed app version; voice feature-flag states; env **key** presence (no secret values); runtime config consistency; deployment topology and drift vs `main` |
| **Access required** | Explicit Owner/DSRG read-only production authorization |
| **Blocking gate** | Binding target architecture admission where architectural feasibility depends on actual prod configuration; otherwise master implementation plan admission |
| **Closure criteria** | Documented read-only attestation artifact with redacted inventory; inconsistencies recorded as findings |
| **Status** | **OPEN_DEFERRED** |
| **Owner approval** | VAI-OD-P0-DEFERRAL-01 |

---

## DEFERRAL-02 — Production Voice database baseline

| Field | Value |
|-------|-------|
| **Evidence area** | `production_voice_db_counts` |
| **Related findings** | VAI-F-P0-001, VAI-F-P0-004 |
| **Why unavailable (P0)** | No database grant; production DB access not authorized |
| **Repo-level verification** | Schema/migrations only |
| **Responsible phase** | Before master implementation plan admission; before data migration or production mutation |
| **Responsible authority** | Voice Assistant Platform + platform data governance |
| **Required verification** | Sanitized aggregate counts; voice-related entities; org assignments; agent/number relationships; legacy records; migration state; data integrity risks |
| **Access required** | Explicit read-only production DB authorization (Tailscale/operator) |
| **Blocking gate** | Master implementation plan admission; any production data migration |
| **Closure criteria** | Read-only SQL attestation record; gaps → findings register |
| **Status** | **OPEN_DEFERRED** |
| **Owner approval** | VAI-OD-P0-DEFERRAL-01 |

---

## DEFERRAL-03 — Provider live inventory

| Field | Value |
|-------|-------|
| **Evidence area** | `provider_live_inventory` |
| **Related findings** | VAI-F-P0-001, VAI-F-P1-005; ODC-VAI-001 (blocked until evidence) |
| **Why unavailable (P0)** | Provider API mutation/read calls not authorized |
| **Repo-level verification** | Adapter code, webhook routes, SDK versions |
| **Responsible phase** | Before **binding** provider topology and provisioning architecture admission |
| **Responsible authority** | Voice Assistant Platform |
| **Required verification** | Read-only Twilio account/subaccount; number inventory; routing; ElevenLabs agents; resource ownership; webhook URLs; capability restrictions; config drift |
| **Access required** | Separate Owner authorization; read-only provider APIs only |
| **Blocking gate** | ODC-VAI-001 final topology selection |
| **Closure criteria** | Redacted provider inventory attestation; drift vs repository expectations documented |
| **Status** | **OPEN_DEFERRED** |
| **Owner approval** | VAI-OD-P0-DEFERRAL-01 |

---

## DEFERRAL-04 — Productive PSTN end-to-end verification

| Field | Value |
|-------|-------|
| **Evidence area** | `productive_pstn_e2e` |
| **Related findings** | VAI-F-P0-001, VAI-F-P0-002, VAI-F-P0-003, VAI-F-P1-005 |
| **Why unavailable (P0)** | Live calls and billable provider ops forbidden in P0 |
| **Repo-level verification** | Staging matrices, orchestration unit tests — not productive PSTN proof |
| **Responsible phase** | Final E2E product certification before general production activation |
| **Responsible authority** | Voice Assistant Platform + Communication Center + Billing (metering) |
| **Required verification** | Controlled inbound/outbound test calls (authorized scope); org resolution; agent init; conversation; authorized tools; transfer/fallback; termination; webhooks; persistence; CC projection; usage/billing reconciliation |
| **Access required** | Explicit call authorization + spending limits |
| **Blocking gate** | General production voice activation; superseding July NO-GO |
| **Closure criteria** | Attested E2E runbook execution record; failures → findings |
| **Status** | **OPEN_DEFERRED** |
| **Owner approval** | VAI-OD-P0-DEFERRAL-01 |

---

## DEFERRAL-05 — Stripe Voice SKU mapping

| Field | Value |
|-------|-------|
| **Evidence area** | `stripe_voice_sku_mapping` |
| **Related findings** | VAI-F-P1-001, VAI-F-P2-009; ODC-VAI-003, ODC-VAI-005, ODC-VAI-COM-* |
| **Why unavailable (P0)** | Stripe mutation forbidden; live mapping not traced |
| **Repo-level verification** | Billing resolver / entitlement code paths (partial) |
| **Responsible phase** | Before Voice **commercial implementation** scope admission |
| **Responsible authority** | Billing & Pricebook (canonical) + Voice commercial integration |
| **Required verification** | Canonical Pricebook mapping; `addon.voice_agent` entitlement; Stripe product/price relationships; trial/usage/overage representation; subscription lifecycle; reconciliation; no duplicate billing authorities |
| **Access required** | Billing workstream coordination; Stripe **read** only until separately authorized |
| **Blocking gate** | Paid Voice add-on launch (OR-VAI-CR-01) implementation |
| **Closure criteria** | Documented mapping artifact approved by Billing authority; COL-02 resolution path chosen via ODC |
| **Status** | **OPEN_DEFERRED** |
| **Owner approval** | VAI-OD-P0-DEFERRAL-01 |

---

## DEFERRAL-06 — Master Admin live UX evidence

| Field | Value |
|-------|-------|
| **Evidence area** | `master_admin_live_screenshots` |
| **Related findings** | VAI-F-P1-006, VAI-F-P1-007; ODC-VAI-004, ODC-VAI-008 |
| **Why unavailable (P0)** | No production operator UI session; local FE not fully rendered in P0 |
| **Repo-level verification** | Code-based UX audit only (`MASTER_ADMIN_UX_AUDIT.md`) |
| **Responsible phase** | Before final Master Admin UX target acceptance and UI implementation admission |
| **Responsible authority** | Voice Assistant Platform + Master Admin / FEUX |
| **Required verification** | Voice configuration screens (desktop/mobile); navigation/workflows; validation states; provider connection UX; diagnostics/errors; design-system consistency vs target control center |
| **Access required** | Prefer isolated staging/Playwright; production observation needs separate authorization |
| **Blocking gate** | ODC-VAI-004 target UX sign-off; implementation admission for redesign |
| **Closure criteria** | Sanitized screenshot/video evidence pack or equivalent staging attestation |
| **Status** | **OPEN_DEFERRED** |
| **Owner approval** | VAI-OD-P0-DEFERRAL-01 |

---

## Phase gate mapping (summary)

| Deferral | Blocks (minimum) |
|----------|------------------|
| DEFERRAL-01 | Target architecture binding (where prod config matters); master implementation plan |
| DEFERRAL-02 | Master implementation plan; production data migration |
| DEFERRAL-03 | ODC-VAI-001 topology binding |
| DEFERRAL-04 | General production activation; NO-GO supersession |
| DEFERRAL-05 | Commercial implementation scope (paid add-on) |
| DEFERRAL-06 | Master UX target acceptance; UI implementation admission |

**Cross-workstream:** X-01 Billing WS — coordinate DEFERRAL-05 only; no files modified in Billing authority by VAI P0 admission.