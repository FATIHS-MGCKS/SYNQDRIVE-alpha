# Billing Dashboard KPI amendment — normative digest manifest

| Field | Value |
|-------|-------|
| **Operation** | `SYNQDRIVE_BILLING_DASHBOARD_KPI_FINAL_OWNER_PLAN_ADMISSION` |
| **Certification merge** | PR [#2602](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2602) @ **`063940c27efac99b7bd80c5956a72040442ec9e8`** |
| **Certification PR HEAD** | **`ab955e2ef114dd0bdc0ba3a41d65a0714f4c40ae`** |
| **Certification CI** | Run [**49162174920**](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/actions/runs/49162174920) — **SUCCESS** @ `ab955e2ef` |
| **Generated** | 2026-12-14 (Europe/Berlin) — admission preparation worker |

## Frozen normative content (@ certification merge tree `063940c27`)

Per-file SHA-256 (UTF-8 file bytes; paths relative to repo root):

| SHA-256 | Path |
|---------|------|
| `ef0fc20d9f4667ff60859641e544a9fcff16dd494325439a5ba30ccd4ba9b54b` | `architecture/billing-saas/plans/BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md` |
| `742ae6b8664a0a3aca1c22dabc8902e318dde52f464efc35427a7e96159772d5` | `architecture/billing-saas/evidence/BILLING_DASHBOARD_KPI_CROSS_WORKSTREAM_HANDOFF_2026-12-10.md` |

**Bundle digest** (sorted lines above, each `hash␠␠path`, newline-terminated; then SHA-256 of that string):

`139df069d09f7cfc18d762b3949ce4315418c614fa6cadb5d0e0200ae791dbec`

Recompute:

```bash
{
  sha256sum architecture/billing-saas/plans/BILLING_DASHBOARD_KPI_PRODUCER_AMENDMENT_PLAN.md
  sha256sum architecture/billing-saas/evidence/BILLING_DASHBOARD_KPI_CROSS_WORKSTREAM_HANDOFF_2026-12-10.md
} | LC_ALL=C sort -k2 | sha256sum
```

**Immutable parent anchors (unchanged by this amendment):**

| Anchor | Commit / SHA-256 |
|--------|------------------|
| Billing P3–P7 plan | `9993e65488c151a2612f809ce45091c00ade1635` |
| Master Dashboard bundle | `ab9b07f36bb72ed04df53322f328a6945b381d35` |
| Port @ dashboard bundle | `6814dcc261c08ee28853052d677bb98bb2da22969289fecdea51490d45a7cd22` |

## Mutable evidence (may change during admission prep; not part of bundle digest)

| Class | Paths |
|-------|-------|
| Admission authority | [`BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md`](../BILLING_DASHBOARD_KPI_AMENDMENT_ADMISSION_RECORD.md) |
| Independent reviews | `architecture/billing-saas/plans/evidence/BILLING_DASHBOARD_KPI_*_REVIEW_*.md` |
| Owner package drafts | `BILLING_DASHBOARD_KPI_OWNER_ADMISSION_PACKAGE_DRAFT_*.md` |
| Scope / drift disposition | [`BILLING_DASHBOARD_KPI_AMENDMENT_SCOPE_INTEGRITY_DISPOSITION_2026-12-14.md`](BILLING_DASHBOARD_KPI_AMENDMENT_SCOPE_INTEGRITY_DISPOSITION_2026-12-14.md) |
| Autonomous matrix | [`BILLING_DASHBOARD_KPI_AUTONOMOUS_IMPLEMENTATION_MATRIX.md`](BILLING_DASHBOARD_KPI_AUTONOMOUS_IMPLEMENTATION_MATRIX.md) |
| Progress ledger append | `architecture/platform-reorientation/PROGRESS_LEDGER.md` |

## Live operational port pin (not frozen in amendment bundle)

Producer and `verify-billing-dashboard-kpi-gate.sh` bind the **current** `billing-dashboard-kpi-port.v1.md` on `main` (may advance after certification via bilateral Dashboard PRs without reopening amendment plan digest):

| As-of `main` @ admission prep | SHA-256 |
|---------------------------------|---------|
| **Operational** | **`74b238ff7a2f1ae56b8424685aadd08f9fe24f21e35103f24e9b02c638c229f7`** |
| Certification-era operational (plan prose @ `ef0fc20d…`) | `e838769350f4fcdd30f91e4e236448ec7b29d15646345192a75df5c2b465df81` |

See scope disposition for lineage (**#2672** → **#2697** P6-PR2).