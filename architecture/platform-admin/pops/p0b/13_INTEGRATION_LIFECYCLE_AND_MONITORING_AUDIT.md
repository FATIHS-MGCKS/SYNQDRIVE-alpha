# POPS-P0B — Integration lifecycle and monitoring audit

**Verdict:** **INTEGRATION_LIFECYCLE_PARTIAL**

## Matrix summary (19 integration rows)

Inherited: `p0a/11_INTEGRATION_LIFECYCLE_MONITORING_MATRIX.md`. P0B re-read contracts in ops composer and health evaluators.

| Integration | Implementation | Monitoring in POPS hub | Notes |
|-------------|----------------|------------------------|-------|
| Stripe | Active | Partial (billing counts) | Diagnostics elsewhere |
| DIMO | Active | Partial | Segments canonical outside POPS |
| High Mobility | Mixed | **GAP** | HM P3B docs on main; hub coverage thin |
| Smartcar | Partial | **GAP** | |
| Voice Assistant | Present | **UNMONITORED** in hub contract | |
| WhatsApp Business | Present | **UNMONITORED** | |
| Resend | Present | **UNMONITORED** | |
| Notifications | Internal | Partial | |

## Lifecycle states

P0B distinguishes **active / disabled / unconfigured / unknown** in code paths but UI does not consistently explain degradation (F25).

## Verified

Intentionally inactive integrations can still influence **overall critical** when misclassified — **PARTIAL** risk (see health audit `09_`).

## Limitations

No integration activation tests; no credential/config inspection in production.