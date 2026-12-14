# SUB P1 — Performance and i18n (SUB-A13)

## Performance

- Tenant billing: eager multi-hook fetch, duplicate invoice query — **inferred** waterfall (SUB-F-010); **no timings captured** in P1.
- MA operational loaders: refetch per navigation; no shared cache with dashboard KPI port.

`PERFORMANCE_VERDICT`: **RISK_INFERRED_UNMEASURED**

## i18n (9 locales)

- MA pricebook P6 + invoice chrome: **localized**.
- MA subscription operational views + tenant SaaS billing tabs: **predominantly hardcoded German** (SUB-F-023).
- Status label inconsistency across EN/DE mix on MA operational views.

`I18N_VERDICT`: **FAIL** for tenant subscription surfaces and MA operational subscription UX relative to platform i18n rules.