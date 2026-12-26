# PRS-U-P4-001 — T2 DI companion admission

| Field | Value |
|-------|-------|
| Finding | `IR-P4001-T2-001` (Grok 4.7 HOLD @ PR HEAD `85c6bd059957939a09601be3f65ec84538d9f63d`) |
| Authority | Coordinator governance **V1.5** §31 (`T2` / `PROTECTED_OR_FUNCTIONAL_EXPANSION` companion handling); scope classifier replay **SC-22** ([#2906](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2906) `cross_module_di_mock` → `REVIEW_REQUIRED`) |
| Admission | Coordinator Project kickoff [`prs-u04001-t2-companion-admission`](/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/internal/prs-u04001-t2-companion-admission.md) (P5.1 t39u) |
| Unit | **PRS-U-P4-001** on [#2919](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2919) |

## Rationale

`ProspectsController` gained constructor dependency `ProspectsResearchCsvTemplateService` (P4-001 template route). Shared Master Admin HTTP security harnesses that mount `ProspectsController` for MFA / privileged-failure coverage ([`PRS-U-P3-007`](../P3_U007_IMPLEMENTATION_EVIDENCE.md) / #2906 pattern) require a Nest DI provider stub or the test modules fail to compile.

Changes are **test wiring only**: import `prospectsResearchCsvTemplateServiceProvider` from [`prospects-research-csv-template.testing.stub.ts`](../../../backend/src/modules/prospects/prospects-research-csv-template.testing.stub.ts). No guard, runtime, auth, or production behavior change in `backend/src/shared/auth/*`.

## Admitted paths (T2 companion — test only)

| Path | Change |
|------|--------|
| `backend/src/shared/auth/master-admin-privileged-failure-audit.http-security.spec.ts` | Add prospects CSV template service provider (2 `ProspectsController` modules) |
| `backend/src/shared/auth/master-admin-remaining-mfa.coverage.spec.ts` | Add provider in Prospects POST MFA harness |

## Scope manifest (§31.4)

```yaml
coordinator:
  unit_id: PRS-U-P4-001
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

Per **SC-22-2906-cross-module-di-mock**, paths outside primary `write_scope_globs` that mock another module’s DI surface classify as **T2** / `REVIEW_REQUIRED` until coordinator companion admission (this document) is present. Independent Grok 4.7 re-review may clear `IR-P4001-T2-001` when blocking findings are otherwise resolved.