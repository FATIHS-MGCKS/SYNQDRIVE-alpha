# PRS — CSV contract audit (P0)

## Empty template download

| Check | Result |
|-------|--------|
| UI download action | **Absent** |
| Static asset in repo | **Absent** |
| Dynamic generator endpoint | **Absent** |
| Owner requirement (OWNER-OBS-02) | **Unmet** — see PRS-F-003 |

**v1.1 proposed** headers (46 columns): [fixtures/research-template-headers.v1.csv](fixtures/research-template-headers.v1.csv) (mirrored by [fixtures/synthetic-template-headers.csv](fixtures/synthetic-template-headers.csv)). P0 **30-column** minimum retained in decision record; seal expands semantics — see [CSV_RESEARCH_CONTRACT_V1.md](CSV_RESEARCH_CONTRACT_V1.md).

**26→30 header correction (P0 seal):** First audit draft had 26 columns and omitted `external_research_id`, `instagram`, `facebook`, and `fleet_status` relative to the historical workbook. The draft was expanded so **no historical business column is silently dropped** (splits documented for fleet count vs confidence; `country` remains additive).

## Upload path (current)

| Step | Implementation | Verdict |
|------|----------------|---------|
| File picker | None | FAIL |
| Drag/drop reads `DataTransfer.files` | No — sets hardcoded name | FAIL PRS-F-002 |
| Size limit 10MB | Claim in UI only — not enforced | FAIL |
| Encoding / BOM | Not applicable — no parser | N/A |
| Delimiter | UI preview assumes comma + snake_case | Fiction only |
| German characters / multiline | Not tested — no parser | UNVERIFIED PRS-F-026 |
| PLZ leading zeros | Would be lost if parsed as number | RISK — use string column (proposed) |
| Phone normalization | None | RISK |
| Unknown / optional values | UI always shows “Valid” chip | FAIL |
| Multiple contacts / URLs | No model | FAIL PRS-F-009 |
| Required fields | UI: company name only; DB: `companyName` + `businessType` | MISMATCH PRS-F-007 |
| Unknown columns | No behavior | FAIL |
| Duplicate detection | Preview text only | FAIL |
| Repeat imports / idempotency | UI fiction; API `createMany` no dedupe | FAIL PRS-F-013 |
| Import preview API | None | FAIL |
| Validation report | None | FAIL |
| Transactional import | `createMany` only — partial failure semantics DB-dependent | PARTIAL |
| Concurrent imports | No locking | UNVERIFIED |
| Import history | Audit `importCount` aggregate only (PR4) | PARTIAL |
| Large files | No protection | FAIL |
| CSV formula injection | Not mitigated (no import) | OPEN for P1 |
| Resource exhaustion | No limits on JSON import array size | RISK |

## Backend import contract (actual)

```
POST /api/v1/admin/prospects/import
Authorization: Bearer <master>
Body: ProspectCreateInput[]  // JSON, not multipart CSV
```

- No CSV parsing layer in `ProspectsModule`.
- `api.prospects` client **missing** `import` helper (PRS-F-012).

## Frontend ↔ backend header drift (mapping preview fiction)

| UI preview column | Maps to (UI label) | Backend field |
|-------------------|-------------------|---------------|
| `company_name` | Company Name | `companyName` ✓ |
| `type` | Business Type | `businessType` — **enum mismatch** |
| `city` | City | `city` ✓ |
| `email` | Email | `email` ✓ |
| `phone` | Phone | `phone` ✓ |
| `fleet_est` | Fleet Size | `fleetSizeEstimate` ✓ |

Historical XLSX columns are **not** represented in preview table.

## Can externally researched CSV be imported without data loss today?

**No.** Path is:

1. UI does not read CSV files.
2. Even if JSON were posted manually to API, **19/27** business fields have no storage (see [FIELD_MAPPING_MATRIX.md](FIELD_MAPPING_MATRIX.md)).
3. Fleet **advertisement count** must not be stored as `fleet_size_estimate` without explicit semantics (Owner constraint).

## Synthetic round-trip test (P0)

| Step | Status |
|------|--------|
| Generate synthetic row | [fixtures/synthetic-research-row.csv](fixtures/synthetic-research-row.csv) |
| Import via UI | **Blocked** — no file IO (PRS-F-002) |
| Import via API with CSV | **Blocked** — endpoint expects JSON |
| Disposable Postgres integration | **NOT_EXECUTED** — no local `DATABASE_URL` on audit agent (PRS-F-026) |
| HTTP audit tests for import mutation | **PASS** 4/4 (`prospects-catalog-admin-audit.http-security.spec.ts`) |

## CSV import current state (summary)

**UI:** mock wizard only. **API:** JSON batch create. **Template:** not present. **Round-trip:** **not achievable** without P1 implementation.