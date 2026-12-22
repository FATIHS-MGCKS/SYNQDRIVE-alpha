---
reviewer: independent-grok-4.7
unit: PRS-U-P3-001
verdict: PASS
---

# PRS-U-P3-001 — independent architecture review

| Field | Value |
|-------|-------|
| Reviewer | independent-grok-4.7 (`bc-dd9eac76-21bb-50fc-99e4-dee79629206c`) |
| Branch | `cursor/prs-p3-u001-prisma-prospect-research-7c93` |
| Reviewed SHA | `6d399807b110968a9b2896d05a9a365334fa1355` |
| Base | `origin/main` @ `c2c4c0440ac6de866d35cc2dfaffb6ee09778728` |
| Diff | `origin/main...HEAD` — `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261222153000_prs_p3_u001_canonical_prospect_research_models/migration.sql` |
| Authoring | Reviewer did **not** author the implementation commit |

## Verdict

**PASS**

## Findings

1. **Scope — PASS.** Unit write scope is `backend/prisma/schema.prisma` + migration. Runtime diff is schema + additive SQL only. No `backend/src/modules/prospects/**` API/DTO/service changes and no backfill job (those belong to PRS-U-P3-002+). Same-PR companions (`architecture/prospects/*`, registry status text, `ChangesView.tsx`) are authority/code-view updates, not unit-scope expansion.

2. **Additive M1; legacy columns preserved — PASS.** Migration `ALTER TABLE "prospects" ADD COLUMN` only; no `DROP`, no `ALTER COLUMN`, no rewrite of existing `prospects` columns. Legacy fields remain on `Prospect`: `companyName`, `businessType`, `website`, `phone`, `email`, `contactName`, `city`, `country`, `fleetSizeEstimate`, `status`, `priority`, `notes`, `lastContactedAt`, `convertedOrgId`, `createdAt`, `updatedAt`. `ProspectStatus` / `ProspectPriority` unchanged. Matches [`MIGRATION_AND_RECOVERY_PLAN.md`](../MIGRATION_AND_RECOVERY_PLAN.md) M1 (additive; destructive M5 deferred).

3. **Hybrid data architecture (PRS-OD-003) — PASS.** Typed relational projections exist: `ProspectCompanyIdentity`, `ProspectLocation`, `ProspectContact`, `ProspectDigitalPresence`, `ProspectFleetProfile`, `ProspectResearchSource`. Versioned `ProspectResearchSnapshot` stores immutable-intent `row_payload` (`Json` → `JSONB NOT NULL`) plus provenance (`contract_version`, `admission_source`, `content_sha256`, sources). Schema comment states typed projections remain authoritative for queries. JSON is a snapshot/round-trip artifact, not the sole canonical store. CSV v1.1 46-column research fields have typed homes (identity on `Prospect`; address on location; web/booking on digital presence; fleet/potential/qualification on fleet profile; `source_url_*` on sources; `researched_at` on snapshot).

4. **Platform-global (PRS-OD-008) — PASS.** `Prospect` and all new `Prospect*` models have no `organizationId` / `organization_id`. `convertedOrgId` remains the existing nullable string linkage, not tenant scoping.

5. **Durable research identity — PASS.** Aligns with [`DURABLE_RESEARCH_IDENTITY_CONTRACT.md`](../DURABLE_RESEARCH_IDENTITY_CONTRACT.md): server `prospectId` UUID unchanged and not import-overwritable at schema level; unique `export_record_ref`; `external_research_namespace` + `external_research_id` with `@@unique([externalResearchNamespace, externalResearchId])` (canonical: unique per namespace, not global business identity). Durable mapping lives on `prospects` rather than a separate mapping table; that still satisfies durable DB lookup for resolution step 2. `lock_version` implements optimistic concurrency named `prospectVersion` in the identity/import contracts and matches existing Prisma `lockVersion` / `@map("lock_version")` convention. `ProspectImportBatch.idempotency_key` remains PRS-U-P4-007.

6. **Naming / map conventions — PASS.** camelCase fields, `@map("snake_case")`, `@@map("plural_snake")`, UUID `@id @default(uuid())`, `createdAt`/`updatedAt` with `@map`, named uniques/indexes, User opposite relations. `latitude`/`longitude` as `Float?` matches other geo models and [`GEOGRAPHIC_VIEW_CONTRACT.md`](../GEOGRAPHIC_VIEW_CONTRACT.md). `npm run prisma:validate` — schema valid.

## Non-blocking notes (do not fail M1)

- PostgreSQL unique `(external_research_namespace, external_research_id)` treats NULLs as distinct; P4 admission should require both-or-neither and may later add a partial unique `WHERE` both are non-null ([`ENTITY_RESOLUTION_CONTRACT.md`](../ENTITY_RESOLUTION_CONTRACT.md): unique where namespace configured).
- Snapshot immutability is documentary + append-only shape (no `updatedAt`); write-path enforcement is PRS-U-P3-009.
- `current_admitted_snapshot_id` FK does not SQL-check that the snapshot’s `prospect_id` equals the owning prospect; application invariant for later units.
- Remaining canonical entities (`ProspectImportBatch`, AI jobs, lifecycle/activities/tasks, conversion attempts) are correctly deferred to later units.
- Prisma `SetNull` warning on validate is pre-existing schema-wide; new Prospect user/snapshot FKs use optional referenced fields.
