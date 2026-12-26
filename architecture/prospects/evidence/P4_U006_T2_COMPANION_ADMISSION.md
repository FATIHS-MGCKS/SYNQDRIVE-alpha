# PRS-U-P4-006 — T2 companion admission (IAM + shared-auth DI)

| Field | Value |
|-------|-------|
| Findings | `IR-P4006-T2-001`, `IR-P4006-DI-001` (Grok 4.7 HOLD @ PR HEAD before remediation) |
| Authority | Coordinator governance **V1.5** §31 (`T2` / `product_runtime` + `cross_module_di_mock`); **SC-22** ([#2906](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2906) class) |
| Admission | Project store remediation kickoff `prs-u04006-remediation-kickoff` |
| Unit | **PRS-U-P4-006** on [#2930](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2930) |

## Owner T2 acknowledgment (CG-V1.5 §31 — #2930 only)

| Field | Value |
|-------|-------|
| Owner | Serin Fatih |
| Scope | **PR #2930** (`PRS-U-P4-006`) only |
| Ack | **APPROVED** — additive `MASTER_PROSPECTS_EXPORT_RESEARCH` product-runtime paths listed below (Prisma enum + migration + Users permission catalog/constants). |
| P5 rebase | Reconcile `ledger_base_sha` aligned to live `origin/main` @ `ca7fffd950eb6516726e421ee6392bc4bb92e18d` per P5 pre-merge directive. |

## Rationale — export permission (`IR-P4006-T2-001`)

`GET /api/v1/admin/prospects/export/research` is guarded by `MASTER_PROSPECTS_EXPORT_RESEARCH` per [`SECURITY_COMPLIANCE_CONTRACT.md`](../SECURITY_COMPLIANCE_CONTRACT.md). Delegated Master Admin operators require a persisted `PlatformPermissionKey` row and JWT claim wiring — the same pattern as P3-005 (`MASTER_PROSPECTS_IMPORT`, etc.). T0 write scope (`backend/src/modules/prospects/**`) alone cannot declare a new platform permission enum value or extend the Users permission catalog without a §31 **T2** companion admission for this unit.

Changes are **additive only**: one enum value, one migration `ALTER TYPE … ADD VALUE`, and catalog/JWT map entries. No guard semantics change beyond enabling the export slug the prospects route already references.

## Rationale — shared-auth DI (`IR-P4006-DI-001`)

`ProspectsController` gained `ProspectsResearchCsvExportService` for P4-006 `GET …/export/research`. Shared Master Admin HTTP harnesses that mount `ProspectsController` for MFA / privileged-failure coverage require Nest DI stubs or modules fail to compile. Test wiring only via [`prospects-research-csv-template.testing.stub.ts`](../../../backend/src/modules/prospects/prospects-research-csv-template.testing.stub.ts).

## Admitted paths

| Path | Change | Finding |
|------|--------|---------|
| `backend/prisma/schema.prisma` | Add `MASTER_PROSPECTS_EXPORT_RESEARCH` to `PlatformPermissionKey` | T2-001 |
| `backend/prisma/migrations/20261226153000_prs_p4_u006_export_research_permission/migration.sql` | Additive enum value | T2-001 |
| `backend/src/modules/users/platform-permissions/master-prospects-platform-permission.catalog.ts` | Wire `EXPORT_RESEARCH` into `MASTER_PROSPECTS_WIRED_PLATFORM_KEYS` + slug map | T2-001 |
| `backend/src/modules/users/platform-permissions/platform-permission.constants.ts` | JWT ↔ enum maps for export research | T2-001 |
| `backend/src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts` | Add `prospectsResearchCsvExportServiceProvider` (2 `ProspectsController` modules) | DI-001 |
| `backend/src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts` | Add export service provider in Prospects POST MFA harness | DI-001 |

## Scope manifest (§31.4)

```yaml
coordinator:
  unit_id: PRS-U-P4-006
  write_scope_globs:
    - backend/src/modules/prospects/**
  t1_authority_module_globs:
    - architecture/prospects/**
  companion_scope_globs:
    - backend/prisma/schema.prisma
    - backend/prisma/migrations/20261226153000_prs_p4_u006_export_research_permission/**
    - backend/src/modules/users/platform-permissions/master-prospects-platform-permission.catalog.ts
    - backend/src/modules/users/platform-permissions/platform-permission.constants.ts
    - backend/src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts
    - backend/src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts
  diff_evidence:
    backend/prisma/schema.prisma:
      kind: product_runtime
      module: platform_iam
    backend/src/modules/users/platform-permissions/*:
      kind: product_runtime
      module: users_invites
    backend/src/shared/auth/*.http-security.spec.ts:
      kind: cross_module_di_mock
      module: prospects
```

## Review expectation

Independent Grok 4.7 re-review may clear `IR-P4006-T2-001` and `IR-P4006-DI-001` when this document is present on the remediated HEAD and local shared-auth Jest passes. Prior P4-005 DI admission does **not** cover export service injection.