# WBI P2 — Meta external readiness register

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Phase** | P2 — plan (documentation only) |
| **Scope** | **Meta Business / Developer account** gates — **separate from** repository code readiness |
| **Extends** | [`p1/META_PROVIDER_CONTRACT.md`](../p1/META_PROVIDER_CONTRACT.md), [`WBI_META_OFFICIAL_CAPABILITY_RESEARCH.md`](../WBI_META_OFFICIAL_CAPABILITY_RESEARCH.md) |
| **Cost stance** | **EUR 0 additional** SynqDrive platform cost for gates below; Meta message/conversation charges follow Meta billing |
| **Implementation** | **NOT AUTHORIZED** (code); Meta mutations require **Owner/Operator** |

## 1. Purpose

Track **external** prerequisites in Meta Business Manager and Developer Console that **cannot** be satisfied by merging SynqDrive code alone. Coordinator **must not** mark a phase production-ready when required Meta rows are `NOT_STARTED`.

## 2. Separation of concerns

| Concern | Owned in repo | Owned in Meta |
|---------|---------------|---------------|
| Webhook HMAC validation | Yes | App secret in Developer Console |
| Tenant routing | Yes | `phone_number_id` registration per WABA |
| Callback URL | Deploy + DNS/TLS | App → Webhooks subscription |
| Template approval | Sync code (WBI-P6) | Business Manager template review |
| Embedded Signup | OAuth handlers (WBI-P6) | ES configuration + permissions |
| Tech Provider / credit line | Readiness docs only | Meta partnership program |

## 3. Environment inventory (template)

| Env | Meta app name | App ID | WABA ID | Test phone_number_id | Callback URL | Status |
|-----|---------------|--------|---------|----------------------|--------------|--------|
| **Local/dev** | (Owner fills) | — | — | Optional simulate only | ngrok / tunnel | `NOT_STARTED` |
| **Meta test** | SynqDrive WA Test | — | — | — | Staging gateway host | `NOT_STARTED` |
| **Production** | SynqDrive WA Prod | — | — | Per-tenant numbers | `https://app.synqdrive.eu/...` | `NOT_STARTED` |

Store **secrets only** in Cursor/Hostinger secret stores — **never** in this register.

## 4. Meta gate register

| Gate ID | Description | Owner action | Code dependency | Blocks |
|---------|-------------|--------------|-----------------|--------|
| **M-01** | Meta Developer App created; WhatsApp product added | Business Manager | — | Any live Graph |
| **M-02** | System user or admin token with required scopes | Token issuance + rotation runbook | Provider send | Outbound live |
| **M-03** | **Test** WABA + test phone number provisioned | Meta test assets | G-META-01/02/03 | Meta test layer |
| **M-04** | App secret configured in deployment secrets | Ops | V-101/V-102 | Webhooks |
| **M-05** | **Central** webhook verify token in secret store (OD-WBI-006) | Ops | V-104 | Gateway verify |
| **M-06** | Test callback URL subscribed; fields: `messages`, `message_template_status_update`, `account_update` (ES) | Developer Console | Phase 1 soak | Inbound live |
| **M-07** | Production TLS endpoint reachable from Meta | DNS + VPS | Deploy | **M-08** |
| **M-08** | Production callback URL switch + challenge | Business Manager (Owner) | **SEC-G-02**, **G-DATA-004-01** | **Production inbound** |
| **M-09** | Per-org WABA/number onboarding via ES v4 (target) | Customer org + Meta flow | WBI-P6 | Self-service connect |
| **M-10** | Message template library approved for production locales | BM template submits | WBI-P6 reminders | Template sends |
| **M-11** | App Review (if required for advanced permissions) | Meta review queue | Feature-specific | Permission expansion |
| **M-12** | Tech Provider / credit line (optional) | Meta partnership | Billing model | **NOT** blocking WBI-P4–6 |
| **M-13** | Business App Coexistence enabled (if product requires) | Meta product settings | WBI-P6 | Coexistence onboarding |
| **M-14** | Data processing terms / Meta DPA acknowledged | Owner legal | CMP-G-01 | Enterprise sales |

## 5. Gate dependencies (external only)

```text
M-01 → M-02 → M-03 → M-06 (test path)
M-01 → M-04 → M-05 → M-06
M-07 → M-08 (production path; after code SEC-G-02)
M-09 → M-10 (customer-facing onboarding)
M-11 optional → advanced API features
```

**Code may merge** with M-* `NOT_STARTED` for **mock-only** phases; **must not** enable production webhooks without **M-08** + data gates.

## 6. WBI-P0-004 / P0-009 (Meta side)

| Risk | Meta remediation | SynqDrive data gate |
|------|------------------|---------------------|
| Same physical number linked to two SynqDrive org configs | Disconnect wrong WABA link in Meta; single canonical org | **G-DATA-004-01** empty |
| Stale `phone_number_id` after number move | Re-run ES / update IDs in config | Re-registry + quarantine drain |

## 7. Verification mapping

| Meta gate | Verification layer |
|-----------|-------------------|
| M-03, M-06 | Meta test ([`VERIFICATION_AND_REGRESSION_MATRIX.md`](VERIFICATION_AND_REGRESSION_MATRIX.md) §5) |
| M-08 | Production soak P-V-03 + webhook metrics |

## 8. Operator checklist (production webhook — external leg)

- [ ] **M-07** health: Meta can reach callback (challenge).
- [ ] **M-05** verify token matches secret store (not DB plaintext).
- [ ] **M-08** subscription fields match gateway parser capabilities.
- [ ] Owner attestation row in evidence (date, operator, app ID **non-secret**).
- [ ] Rollback: previous callback URL documented ([`CONTROLLED_RELEASE_PLAN.md`](CONTROLLED_RELEASE_PLAN.md)).

## 9. Explicit non-goals

| Item | Status |
|------|--------|
| Automate Meta Business Manager changes from CI | **NOT APPROVED** |
| Store Meta tokens in git | **PROHIBITED** |
| BSP primary provider | **NOT APPROVED** (OD-WBI-003) |

## 10. Implementation authorization

Updating this register is documentation-only. **Meta account mutations** remain Owner/Operator actions; P2 code admission does not imply Meta gates are satisfied.