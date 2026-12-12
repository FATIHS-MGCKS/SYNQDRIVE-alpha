# WBI P2 — Data migration and cutover plan

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_WBI_P2_MASTER_IMPLEMENTATION_PLAN` |
| **Phase** | P2 — implementation plan (documentation only until Owner admission) |
| **Implementation** | **NOT AUTHORIZED** by this document alone |
| **Baseline schema** | `OrgWhatsAppConfig` @ `backend/prisma/schema.prisma` (1:1 `organizationId`, non-unique `phoneNumberId` index) |
| **Target model** | [`p1/LOGICAL_DOMAIN_AND_DATA_MODEL.md`](../p1/LOGICAL_DOMAIN_AND_DATA_MODEL.md) §7 |
| **Strategy parent** | [`p1/MIGRATION_CUTOVER_STRATEGY.md`](../p1/MIGRATION_CUTOVER_STRATEGY.md) |
| **Owner decisions** | OD-WBI-001 (multi-number), OD-WBI-006 (gateway), OD-WBI-005 (CC) |

## 1. Purpose

Concrete, ordered **data and routing cutover** steps from today's `OrgWhatsAppConfig` monolith to the P1 logical model, with **hard gates** on **WBI-P0-004** and **WBI-P0-009** before any production Meta webhook URL change.

## 2. Non-negotiable pre-production gates (WBI-P0-004 / WBI-P0-009)

**Finding:** Active rows with the same `phone_number_id` across organizations cause `findFirst` webhook routing to attach inbound events to the wrong tenant.

| Gate ID | Check | Method | Pass criterion | Blocks |
|---------|-------|--------|----------------|--------|
| **G-DATA-004-01** | Duplicate active `phone_number_id` across orgs | Read-only SQL on **staging then production** (Owner-authorized read) | **Zero** rows in duplicate set (see §3.1) | Unique constraint migration; **production webhook cutover** |
| **G-DATA-004-02** | Orphan `phone_number_id` on conversations | Compare `WhatsAppConversation.phoneNumberId` to owning org config | No conversation references another org's ID | Phase 4 conversation backfill |
| **G-DATA-009-01** | Post-migration registry uniqueness | Partial unique index on **active** phone registry (target) | At most one `ACTIVE` row per `phone_number_id` globally | Meta subscription to new gateway URL |
| **G-DATA-009-02** | Ambiguity integration test | CI fixture: two orgs, same ID → **quarantine**, no tenant attach | Test green on release SHA | Deploy promoting gateway router |

**Fail-closed rule:** If **G-DATA-004-01** fails, **stop** — remediate data (disconnect wrong org, re-assign number in Meta, or offboard tenant) before schema constraints or production webhooks.

## 3. Preflight — production and staging (read-only)

### 3.1 Duplicate detection query (illustrative)

Run against `org_whatsapp_configs` before any uniqueness migration:

```sql
-- Rows sharing the same Meta phone_number_id among connected/active configs
SELECT phone_number_id,
       COUNT(*) AS row_count,
       array_agg(organization_id) AS org_ids
FROM org_whatsapp_configs
WHERE phone_number_id IS NOT NULL
  AND (is_connected = true OR is_active = true)
GROUP BY phone_number_id
HAVING COUNT(*) > 1;
```

Expected result set: **empty**. Non-empty → record in change evidence; Owner remediation ticket.

### 3.2 Inventory export (per cutover)

| Export | Source | Use |
|--------|--------|-----|
| E1 | All `OrgWhatsAppConfig` | Migration row mapping |
| E2 | `WhatsAppConversation` counts per org | Backfill scope |
| E3 | `WhatsAppWebhookEvent` backlog depth | Cutover window sizing |
| E4 | Meta Business Manager phone ↔ org mapping | External reconcile ([`META_EXTERNAL_READINESS_REGISTER.md`](META_EXTERNAL_READINESS_REGISTER.md)) |

## 4. Migration phases (data plane)

Phases align with [`p1/MIGRATION_CUTOVER_STRATEGY.md`](../p1/MIGRATION_CUTOVER_STRATEGY.md) §2. **Production webhook URL change** is allowed only after Phase **1** data gates **and** §5 webhook cutover checklist.

### Phase 1 — Hardening (no split table yet)

| Step | Action | Data touch | Rollback |
|------|--------|------------|----------|
| 1.A | Deploy gateway router **dark** (parse only, no tenant commit) | None | Disable flag |
| 1.B | Add **unique partial** index on target registry table **or** interim constraint on `org_whatsapp_configs.phone_number_id` where `is_active` | DDL migration | Drop index (Owner window only) |
| 1.C | Replace `findFirst` with deterministic lookup + quarantine table for unknown IDs | New rows in quarantine | Feature flag → legacy router **short window** |
| 1.D | Verify-token custody move (secret store) | Copy `webhook_verify_token`; deprecate plaintext read path | Keep legacy verify endpoint dual-hosted per Owner window |

**Gate:** **G-DATA-004-01**, **G-DATA-009-01** must pass **before** 1.B on production.

### Phase 2 — Commercial / entitlement

| Step | Action | Data touch |
|------|--------|------------|
| 2.A | Runtime `addon.whatsapp` guards | None |
| 2.B | Document suspension → `is_active` / ingest policy | Optional flag flip only |

### Phase 3 — Outbound outbox (OD-WBI-007)

| Step | Action | Data touch |
|------|--------|------------|
| 3.A | Introduce dispatch/outbox tables | New tables |
| 3.B | Backfill none required day-one; new sends use outbox | — |

### Phase 4 — Split `OrgWhatsAppConfig` (OD-WBI-001)

| Step | Action | From → To |
|------|--------|-----------|
| 4.1 | Create `OrgWhatsAppSettings` (name per implementation PR) | Copy org-level flags: `aiMode`, `aiCan*`, `serviceWindowOpen`, automation fields **excluding** Meta identity |
| 4.2 | Create `WhatsAppBusinessAccount` | `wabaId`, `metaApiVersion`, connection metadata from legacy row |
| 4.3 | Create `WhatsAppPhoneNumber` | `phoneNumber`, `phoneNumberId`, `providerStatus`, `connectedAt`, per-number active flag |
| 4.4 | **One legacy row → one settings + one primary number** | Default for all P0 orgs |
| 4.5 | Backfill `WhatsAppConversation.phoneNumberId` | `COALESCE(conversation.phone_number_id, config.phone_number_id)` scoped by `organization_id` |
| 4.6 | Read-through shim | Services read legacy table via adapter until Phase 4 soak complete |

**Migration script contract (target):**

1. Transaction per organization (or batched with savepoints).
2. Skip org if `phone_number_id` would violate global uniqueness → quarantine list for Owner.
3. Emit audit event `WHATSAPP_CONFIG_MIGRATED` per org.
4. Idempotent: second run no-ops when target rows exist.

### Phase 5 — Communication Center projection (OD-WBI-005)

| Step | Action | Data touch |
|------|--------|------------|
| 5.A | Enable `WBI_CC_PROJECTION_V1` per org ([`p1/OPEN_PARAMETERS_REGISTER.md`](../p1/OPEN_PARAMETERS_REGISTER.md) WBI-PARAM-007) | Projection rows in CC tables |
| 5.B | Reconciliation job: thread count parity sample | Read/compare only first |
| 5.C | Sunset legacy HTTP compatibility layer | No delete of WBI messages until reconciliation sign-off |

### Phases 6–8

Automation rename / Meta depth / future AI attach: **no additional OrgWhatsAppConfig split**; optional column rename `ai_mode` → `automated_reply_mode` in Phase 6 with expand-contract migration.

## 5. Production webhook cutover sequence (Meta + data)

**Prerequisite:** [`META_EXTERNAL_READINESS_REGISTER.md`](META_EXTERNAL_READINESS_REGISTER.md) Meta gates **M-*** complete for target environment.

| Order | Activity | Owner role |
|-------|----------|------------|
| W1 | CI green on exact deploy SHA | Coordinator |
| W2 | **G-DATA-004-01** on production DB snapshot or read-only query | Operator |
| W3 | Deploy gateway + quarantine (Phase 1) with **ingress flag off** | Coordinator + Owner deploy auth |
| W4 | Staging Meta test app → challenge new verify URL | Operator |
| W5 | Enable ingress processing on staging; soak 24h | Operator |
| W6 | Production Meta App → update callback URL to central gateway | Operator (Business Manager) |
| W7 | Enable production ingress flag per [`CONTROLLED_RELEASE_PLAN.md`](CONTROLLED_RELEASE_PLAN.md) | Operator |
| W8 | Monitor quarantine depth + tenant attach errors | On-call |

**Dual-verify window:** Legacy GET verify (with `phone_number_id` query) may run in parallel **only** during Owner-approved maintenance; retire after W6 succeeds.

## 6. Rollback (data-safe)

| Scenario | Action | Data integrity |
|----------|--------|----------------|
| Gateway mis-routes | Disable ingress flag; revert Meta URL to previous endpoint | No mass delete |
| Split migration partial | Shim continues reading legacy; drop new tables only if empty | Restore from backup if mixed writes occurred |
| Unique constraint violation on deploy | **Do not** force DDL; hold deploy | Fix duplicates per §3.1 |

## 7. Evidence artifacts (per cutover)

| Artifact | Path pattern |
|----------|----------------|
| Preflight SQL output | `architecture/whatsapp/evidence/WBI_P2_CUTOVER_PREFLIGHT_<env>_<date>.md` |
| Migration row counts | Same evidence file |
| Post-cutover quarantine sample | Linked from release attestation |

## 8. Traceability

| Finding | Addressed by |
|---------|----------------|
| WBI-P0-004 | §2 gates, Phase 1.1.B, §5 |
| WBI-P0-009 | §2 gates, Phase 1 quarantine |
| WBI-P0-008 | Phase 4 split |
| WBI-P0-020 | Phase 1.1.D |
| WBI-P0-003 | Phase 1 verify contract + §5 dual-verify retirement |

## 9. Implementation authorization

| Item | Status |
|------|--------|
| Execute migrations or DDL | **NOT AUTHORIZED** until [`PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md`](PROPOSED_AUTONOMOUS_ADMISSION_RECORD.md) → Owner activation |
| Production webhook change | **NOT AUTHORIZED** until §2 gates + Meta register + Owner deploy |