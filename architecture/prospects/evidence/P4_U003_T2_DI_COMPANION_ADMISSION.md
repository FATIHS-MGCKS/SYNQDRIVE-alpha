# PRS-U-P4-003 — T2 DI companion admission

| Field | Value |
|-------|-------|
| Finding | `IR-P4003-T2-001` (Grok 4.7 HOLD @ PR HEAD `29504df1778093f772cd6eccd5c6e565e63a3971`) |
| Authority | Coordinator governance **V1.5** §31 (`T2` / `PROTECTED_OR_FUNCTIONAL_EXPANSION` companion handling); scope classifier replay **SC-22** ([#2906](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2906) `cross_module_di_mock` → `REVIEW_REQUIRED`) |
| Admission | Coordinator Project kickoff [`prs-u04003-t2-remediation-kickoff`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/internal/prs-u04003-t2-remediation-kickoff.md) |
| Unit | **PRS-U-P4-003** on [#2925](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2925) |

## Rationale

`ProspectsController` gained constructor dependencies `ProspectsResearchCsvImportPreviewService` (and retained `ProspectsResearchCsvTemplateService`) for P4-003 `POST …/import/preview`. Shared Master Admin HTTP security harnesses that mount `ProspectsController` for MFA / privileged-failure coverage ([`PRS-U-P3-007`](../P3_U007_IMPLEMENTATION_EVIDENCE.md) / #2906 pattern) require Nest DI provider stubs or the test modules fail to compile.

Changes are **test wiring only**: import `prospectsResearchCsvImportPreviewServiceProvider` (and template provider where already present) from [`prospects-research-csv-template.testing.stub.ts`](../../../backend/src/modules/prospects/prospects-research-csv-template.testing.stub.ts). No guard, runtime, auth, or production behavior change in `backend/src/shared/auth/*`.

## Admitted paths (T2 companion — test only)

| Path | Change |
|------|--------|
| `backend/src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts` | Add prospects import preview service provider (2 `ProspectsController` modules) |
| `backend/src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts` | Add provider in Prospects POST MFA harness |

## Scope manifest (§31.4)

```yaml
coordinator:
  unit_id: PRS-U-P4-003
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

Per **SC-22-2906-cross-module-di-mock**, paths outside primary `write_scope_globs` that mock another module’s DI surface classify as **T2** / `REVIEW_REQUIRED` until coordinator companion admission (this document) is present. Independent Grok 4.7 re-review may clear `IR-P4003-T2-001` when blocking findings are otherwise resolved.