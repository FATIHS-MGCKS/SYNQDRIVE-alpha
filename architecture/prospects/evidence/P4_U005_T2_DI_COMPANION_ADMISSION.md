# PRS-U-P4-005 — T2 DI companion admission

| Field | Value |
|-------|-------|
| Finding | `IR-P4005-T2-001` (Grok 4.7 HOLD @ PR HEAD `a9e2f76e1e90c240a8e070fd6b03f87796294542`) |
| Authority | Coordinator governance **V1.5** §31 (`T2` / `cross_module_di_mock` → `REVIEW_REQUIRED`); **SC-22** ([#2906](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2906) class) |
| Admission | Coordinator remediation kickoff [`prs-u04005-remediation-kickoff`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/internal/prs-u04005-remediation-kickoff.md) |
| Unit | **PRS-U-P4-005** on [#2929](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2929) |

## Rationale

`ProspectsController` gained `ProspectsResearchCsvImportConfirmService` for P4-005 `POST …/import/confirm`. Shared Master Admin HTTP harnesses that mount `ProspectsController` for MFA / privileged-failure coverage require Nest DI stubs or modules fail to compile.

Changes are **test wiring only**: import `prospectsResearchCsvImportConfirmServiceProvider` from [`prospects-research-csv-template.testing.stub.ts`](../../../backend/src/modules/prospects/prospects-research-csv-template.testing.stub.ts). No guard, runtime, auth, or production behavior change in `backend/src/shared/auth/*`.

## Admitted paths (T2 companion — test only)

| Path | Change |
|------|--------|
| `backend/src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts` | Add `prospectsResearchCsvImportConfirmServiceProvider` (2 `ProspectsController` modules) |
| `backend/src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts` | Add confirm service provider in Prospects POST MFA harness |

## Scope manifest (§31.4)

```yaml
coordinator:
  unit_id: PRS-U-P4-005
  write_scope_globs:
    - backend/src/modules/prospects/**
  t1_authority_module_globs:
    - architecture/prospects/**
  companion_scope_globs:
    - backend/src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts
    - backend/src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts
  diff_evidence:
    backend/src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts:
      kind: cross_module_di_mock
      module: prospects
    backend/src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts:
      kind: cross_module_di_mock
      module: prospects
```

## Review expectation

Per **SC-22-2906-cross-module-di-mock**, admitted companion paths classify as **T2** with this document present. Independent Grok 4.7 re-review may clear `IR-P4005-T2-001` when blocking findings are otherwise resolved. Prior P4-003 / P4-001 companion admissions do **not** cover this unit.