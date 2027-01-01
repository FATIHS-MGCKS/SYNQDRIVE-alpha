# PRS-U-P7-001 (#2962) — rr2 independent architecture/security review

| Field | Value |
|-------|-------|
| Reviewer agent | `bc-4c82893d-1d69-5ccf-bbb4-6657e3621629` |
| `originalModelName` | `grok-4.7` (verified via `cursor-cloud` run-info) |
| Role | Independent reviewer — **not** implementer `bc-220a2d82-4316-57e8-a1e1-69d647106a74` |
| Date | 2027-01-01 17:05 (Europe/Berlin) |
| Mode | Independent review of live PR HEAD. Attestation committed on the PR branch after certifying `9a17558c`. **Do not merge.** |
| PR | [#2962](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2962) |
| Reviewed HEAD | `9a17558cb075d71ae4c1cbae6370eca62fdaf58f` |
| Substance HEAD | `79a6555159d04993c8c88afdf282bdfdea4cd0bf` (S-P7-003 xact lock + tx recheck). `9a17558c` is a docs pin of that substance HEAD in `P7_U001_IMPLEMENTATION_EVIDENCE.md`. |
| Ignored SHA | Implementer-reported `f655532c44c48c78f12bc34734551a16d7509635` is **not** on the remote and was **not** certified. Prior merge candidate `524e5bd2e` remains unmerged. |
| Diff base (PR) | `main@7c841aced01b2cbaaa122f6906e0bfd38e49d4f6` |
| Current `origin/main` at attestation | `7c841aced01b2cbaaa122f6906e0bfd38e49d4f6`. PR is **0 behind / 6 ahead**. GitHub `mergeable=true`, `mergeable_state=blocked`. GitHub `changed_files=24`. |
| Scope | Fresh Grok 4.7 rr2 of PRS-U-P7-001. Mandatory Supervisor items 1–3 (S-P7-003 lock span, global conversion-create lock, PG concurrency evidence). Full P7-001 admission, S-P7-002 (no prospect-email admin), convert `501`, no `organizations/**` edits. |
| Document status | **Final rr2 attestation.** Verdict is **FAIL**. Coordinator §30.7 must **not** treat this HEAD as merge-ready. This FAIL does **not** itself merge. |

## §30.1 attestation fields

| Field | Value |
|-------|-------|
| `reviewed_head_sha` | `9a17558cb075d71ae4c1cbae6370eca62fdaf58f` |
| `implementer_agent_id` | `bc-220a2d82-4316-57e8-a1e1-69d647106a74` |
| `remediation_agent_id` | `SAME_AS_IMPLEMENTER` — S-P7-001/002/003 remediations landed on the same implementer execution |
| `reviewer_agent_id` | `bc-4c82893d-1d69-5ccf-bbb4-6657e3621629` |
| `reviewer_model` | `grok-4.7` |
| `verdict` | `FAIL` |
| `blocking_findings` | `IR-P7-001-B-001` OPEN; `IR-P7-001-B-002` OPEN |
| `independence_attestation` | `true` |
| `t2_owner_gated` | `false` — live diff has no workflow / `package.json` / guard T2; convert-deferred spec is an existing P3 companion |
| `merge_ready` | `false` |

Coordinator §30.7 GitHub comment payload (copy-ready). **This reviewer did not post it.**

```json
{
  "reviewed_head_sha": "9a17558cb075d71ae4c1cbae6370eca62fdaf58f",
  "implementer_agent_id": "bc-220a2d82-4316-57e8-a1e1-69d647106a74",
  "remediation_agent_id": "SAME_AS_IMPLEMENTER",
  "reviewer_agent_id": "bc-4c82893d-1d69-5ccf-bbb4-6657e3621629",
  "reviewer_model": "grok-4.7",
  "verdict": "FAIL",
  "blocking_findings": [
    { "id": "IR-P7-001-B-001", "severity": "BLOCKING", "status": "OPEN" },
    { "id": "IR-P7-001-B-002", "severity": "BLOCKING", "status": "OPEN" }
  ],
  "independence_attestation": true,
  "t2_owner_gated": false,
  "merge_ready": false
}
```

## Overall verdict

**FAIL**

Pinned HEAD `9a17558cb075d71ae4c1cbae6370eca62fdaf58f` matches GitHub PR #2962 `head.sha` and live branch `cursor/prs-u-p7-001-conversion-saga-6a74`. Live PR `base.sha` is `7c841aced01b2cbaaa122f6906e0bfd38e49d4f6` and equals live `origin/main`. Re-pinned immediately before this attestation.

S-P7-003 **code shape** is present: the create path uses one interactive `prisma.$transaction`, `acquirePgAdvisoryXactLock64(tx, prospectConversionGlobalOrgCreateLockKey())`, and `duplicateCheckInTransaction` on that tx client, then `await createWithAdmin` before commit. Session locks are gone from the saga. The global key is constant (`prospect-conversion-org-create:global`). Convert HTTP remains `501` `PRS_CONVERSION_DEFERRED_P7`. No `backend/src/modules/organizations/**` edits. No workflow edits. Default Jest skips the PG spec unless `PRS_P3_ADMIN_POSTGRES_INTEGRATION=1`.

Those mechanics are **not** sufficient for PASS. Independent disposable-PG re-runs on this HEAD failed the required VAT vs legal-only case in 5 of 6 executions. The worker 3/3 PASS log is not reproducible. Separately, the real Organizations create path writes `status: PENDING`, and PRS-AF-004 duplicate-check only scores `ACTIVE`/`SUSPENDED` rows, so a serialized waiter can recheck `NO_MATCH` after `createWithAdmin` and create a second organization. The PG harness hides that hole by inserting `ACTIVE` orgs.

Exact-head CI on `9a17558c` was **not** terminal at attestation time (`CI gate (all critical jobs)` had not reported). PASS is independently forbidden by the two OPEN blocking findings. This reviewer does not merge.

## BLOCKING findings

| id | severity | status | Finding |
|----|----------|--------|---------|
| `IR-P7-001-B-001` | BLOCKING | OPEN | Required VAT vs legal-only PG case is order-dependent and fails independent re-execution. Evidence claim of 3/3 PASS is not reproducible on HEAD `9a17558c`. |
| `IR-P7-001-B-002` | BLOCKING | OPEN | Real `OrganizationsService.createWithAdmin` persists `PENDING`. AF-004 recheck ignores `PENDING`. Global xact lock + recheck therefore does not prevent a second create on the production port. |

**OPEN BLOCKING count: 2.**

### IR-P7-001-B-001 — VAT vs legal-only PG evidence is not reliable

Supervisor item 3 required a disposable-PG case for VAT vs without-VAT parallel create, plus `pg_locks` clean after. HEAD has that case:

```215:255:backend/src/modules/prospects/conversion/prospect-conversion.postgres.integration.spec.ts
  it('serializes VAT vs legal-only identity paths (divergent per-seed keys, global lock)', async () => {
    // ...
    expect(createInvocations).toBe(1);
    expect([a, b].filter((o) => o.kind === 'created')).toHaveLength(1);
    expect([a, b].filter((o) => o.kind === 'linked')).toHaveLength(1);
  });
```

Independent re-run on loopback `prs_p3_u010_local` at substance HEAD `79a655515` / certified HEAD `9a17558c`:

| Run | Result |
|-----|--------|
| 1 | 3/3 PASS |
| 2–5 | VAT vs legal-only FAIL (`linked` length 0; `createInvocations` still 1) |
| 6 (logged) | same FAIL — `/cursor/stores/bc-01a29df8-8b32-777a-a998-fee2744b6add/artifacts/prs-p7-u001-rr2-independent-pg-run.log` |

Worker evidence cites **3/3 PASS** (`architecture/prospects/evidence/P7_U001_IMPLEMENTATION_EVIDENCE.md` and `/opt/cursor/artifacts/prs-p7-u001-postgres-integration-pass.log`). That 5-line summary is compatible with a single lucky schedule. It is not a stable gate.

Root cause of the flake, confirmed by a reviewer probe:

- Legal-only prospect carries `legalNameNormalized=parallel-test-legal` + domain `divergent-lock.example`, **no VAT**.
- VAT prospect carries `vatIdNormalized=DEPARALLEL001` + the same legal name, **no website**.
- Harness `createWithAdmin` mock does **not** persist `website`. Created org therefore has legal name + (sometimes injected) VAT, and `website: null`.
- If the VAT prospect wins the lock, it creates that org. The legal-only waiter rechecks, matches **legal name only**, which AF-004 classifies as **weak** → `MATCH_AMBIGUOUS` → `kind: 'blocked'`. Probe output: legal-only `blocked` / `ENTITY_AMBIGUOUS`, VAT `created`, `createInvocations=1`.
- If the legal-only prospect wins, the mock writes `vatId = orgData.vatId ?? sharedVat`, so the created org **gains** `DEPARALLEL001`. The VAT waiter then `MATCH_UNIQUE`s and links. That is the only schedule that satisfies the spec.

The first two PG cases (same prospect; two prospects with the same VAT+legal identity) passed on every independent run. `afterEach` `pg_locks` granted-count for the global key halves was 0 after those cases. The VAT vs legal-only assertion is the failing Supervisor case.

Default `npx jest prospect-conversion.postgres.integration` without the opt-in flag: **3 skipped**. No `.github/workflows/**` file sets `PRS_P3_ADMIN_POSTGRES_INTEGRATION`. OD-07 / no workflow edits: **PASS**. The missing CI execution is why this flake survived.

### IR-P7-001-B-002 — recheck cannot see `createWithAdmin` PENDING orgs

S-P7-003 required the lock to span recheck **and** `createWithAdmin` so the waiter observes the first create. HEAD does hold the global xact lock across both calls. Recheck still cannot see the row that production create writes.

`mapProspectToConversionOrganizationFields` does not set `status`. `OrganizationsService.createWithAdmin` calls `buildOrganizationCreateInput`, which defaults omitted status to **`PENDING`**:

```187:203:backend/src/modules/organizations/organizations.service.ts
  private buildOrganizationCreateInput(
    data: Record<string, unknown>,
  ): Prisma.OrganizationCreateInput {
    return {
      companyName: String(data.companyName ?? ''),
      // ...
      status: this.toOrgStatusEnum(String(data.status ?? 'PENDING')),
```

PRS-AF-004 prefetch scores only `ACTIVE` and `SUSPENDED`:

```23:26:backend/src/modules/organizations/organizations-duplicate-check.service.ts
const ELIGIBLE_STATUSES: OrganizationStatus[] = [
  OrganizationStatus.ACTIVE,
  OrganizationStatus.SUSPENDED,
];
```

Reviewer probe on the same disposable DB:

| Org fixture | Duplicate-check |
|-------------|-----------------|
| `PENDING` + VAT `DEPARALLEL001` | `NO_MATCH`, 0 candidates |
| `ACTIVE` + VAT `DEACTIVE0001` | `MATCH_UNIQUE`, 1 candidate |

Sequence on the **real** port (handoff present):

1. Request A takes the global xact lock, rechecks `NO_MATCH`, `createWithAdmin` commits a **PENDING** org, A commits and releases the lock.
2. Request B takes the lock, `duplicateCheckInTransaction` still sees `NO_MATCH` because the new org is `PENDING`.
3. B routes `CREATE_NEW` and calls `createWithAdmin` again.

The PG harness never calls `OrganizationsService.createWithAdmin`. Its mock `prisma.organization.create` omits `status`, and the schema default is `ACTIVE`, so recheck finds the mock row. Tests 1 and 2 therefore pass while the production create path remains racy.

This is a consumer-contract defect on the P7-001 create path. Convert HTTP is still `501`, so live MA convert cannot currently fire the race. The Supervisor race gate exists specifically to certify that create path before enablement. Certifying it on a mock that writes `ACTIVE` is not sufficient.

## Supervisor items 1–3

| Item | Verdict | Evidence |
|------|---------|----------|
| 1. S-P7-003 single-connection/xact lock spans recheck + `createWithAdmin`; no pooled session lock leak; unlock fail-closed if applicable | **FAIL** (span present; race safety not achieved on real create) | Saga uses `$transaction` + `pg_advisory_xact_lock` on the tx client. Session lock helpers remain in `pg-advisory-lock.util.ts` with fail-closed unlock, unused by the saga. Xact locks release on commit/rollback, so session unlock is N/A on this path. Recheck after real `createWithAdmin` misses `PENDING` (**B-002**). |
| 2. Global conversion-create lock key; VAT vs legal-only parallel cannot double-create | **FAIL** on the required parallel case as specified | Lock key is global. Mock-path VAT vs legal-only did not double-create in the failing runs (`createInvocations=1`) but the waiter **blocked** rather than linked, and the spec failed. Real `createWithAdmin` can still double-create because recheck misses `PENDING` (**B-002**). |
| 3. PG concurrency evidence: spec opt-in; no workflow edits (OD-07); worker logs referenced; VAT vs without VAT; `pg_locks` clean after | **FAIL** | Opt-in and OD-07 hold. Worker log is cited. Independent re-run does **not** reproduce 3/3 PASS (**B-001**). `pg_locks` predicate does observe the negative global key halves (`[-1454915959, -1994696642]`); cleanliness after completed cases held. |

## Full P7-001 admission and hard bans

| Check | Result |
|-------|--------|
| Unit PRS-U-P7-001 steps 1–4 skeleton | Present: `ProspectConversionAttempt`, routing, AF-004 consumer port, field-mapping hooks |
| S-P7-002 no prospect-email / bootstrap admin | **PASS** — production resolution returns `deferred` / `PRS_CONVERSION_ADMIN_HANDOFF_DEFERRED_P7_006` unless explicit `organizationCreateHandoff`; no `prospect-convert+*` / prospect-email admin in prospects conversion runtime |
| Convert HTTP | **PASS** — `ProspectsService.convertToOrganization` still throws `NotImplementedException` `501` `PRS_CONVERSION_DEFERRED_P7` with `raceSafetyGate: PENDING_SUPERVISOR_VERIFICATION`. Reviewer unit run: `prospects-convert-deferred` included in 12/12 PASS |
| No `organizations/**` edits | **PASS** — `git diff --name-only origin/main...HEAD -- backend/src/modules/organizations` empty |
| No `prisma.organization.create` in prospects runtime | **PASS** — only the PG harness mock creates orgs |
| No workflow / `package.json` edits | **PASS** |
| Live diff path count | 24 files, matching evidence table |
| Unit tests | Reviewer: `npm test -- --runInBand prospect-conversion-routing prospect-conversion-saga.service prospects-convert-deferred` → **3 suites, 12 tests PASS** |

## Non-blocking notes

- PR body `ARCHITECTURE_GOVERNANCE` records Prospects registry `AUTHORITY_ACTIVE`. Live registry row is `AUDIT_IN_PROGRESS`. Not a merge-gate substitute for B-001/B-002.
- `createWithAdmin` still opens a nested pool transaction. Serialization depends on the outer xact lock remaining held until that call returns. Prisma interactive timeout default is 5000 ms; not independently timed here.
- `routeProspectConversionDuplicateOutcome` still computes per-signal `lockSeed`; the saga no longer uses it for locking.
- Convert remains fail-closed. That limits production blast radius. It does not close the Supervisor race gate.

## CI on certified HEAD

Exact-head Checks API `filter=latest` on `9a17558cb075d71ae4c1cbae6370eca62fdaf58f` at 2027-01-01 17:05 Europe/Berlin: `total_count=40`; **0 failure**; 18 still pending/queued; `CI gate (all critical jobs)` **not yet reported**. PASS requires that gate SUCCESS on this SHA. This attestation is **FAIL** on blocking findings regardless of later CI.

## What would be required for a later PASS

1. Recheck after create must observe the organization `createWithAdmin` actually inserts (today `PENDING`), or conversion create must persist a status AF-004 scores — without editing `organizations/**` unless a producer PR is admitted.
2. VAT vs legal-only PG case must pass repeatedly on disposable PG, with fixtures the real matcher can uniquely resolve (or assertions that match fail-closed outcomes). Harness must not inject VAT onto a legal-only create.
3. Fresh independent re-run of the PG spec, plus exact-head `CI gate (all critical jobs)` SUCCESS.

This reviewer does not merge. Coordinator §30.7 must not record PASS on `9a17558c`.
