# POPS-P0B — Domain audit bundle (consolidated deliverables 2–5, 9–21)

Independent assessment per P0B coverage matrix. Sub-agent reports reconciled by coordinator.

| Domain | § | Verdict (short) |
|--------|---|-----------------|
| Dashboard / XWS | `06_` | **ARCHITECTURAL_INCONSISTENCY** — shared projection, divergent inputs |
| Backend / API | `01_`, `07_`–`08_` | Projection-only incidents; 13+ `/admin/ops/*` routes functional |
| Persistence | `07_` | **NO** incident table |
| Health / status | `09_` | Multiple authorities; threshold/precedence gaps |
| Diagnostics | `10_` | **CONFIRMED_CAPABILITY_GAP** |
| Billing / Stripe | `11_` | Count-based incidents; diagnostics in Billing authority |
| Telemetry / workers | `12_` | Queues vs monitoring alerts split; F15/F16 BE-primary |
| Integrations | `13_` | 19-row contract gaps (Voice/WhatsApp/Resend/HM) |
| Infrastructure / OBS | `14_` | Prometheus/Grafana flags; deferred observability split |
| Runbook / Grafana | `15_` | **CONFIRMED_DEFECT** dead relative runbook links |
| Frontend nav / state | `16_` | F03/F02/F20 confirmed |
| Mobile / a11y | `17_` | Code patterns present; F24 **UNVERIFIED** runtime |
| Nine locales | `18_` | **CONFIRMED_DEFECT** hub i18n debt |
| Security | `19_` | Master admin guards; diagnostics redaction partial |
| Performance | `20_` | Duplicate polling; full recompose per request |
| Production parity | `21_` | P0A SSH baseline; **NOT_REFRESHED** this pass |

## 09 — Health aggregation and status semantics

See `01_` § health, `backend` traces: `evaluatePlatformOperationalStatus`, `computeDomainStatus`, `computeGlobalState`. **Verdict:** **ARCHITECTURAL_INCONSISTENCY** + **DESIGN_LIMITATION** (F14, F18, F25). Edge always `unknown`; support domain `unknown` in Ops; evaluator resilience input `null` while resilience incidents emitted.

## 10 — Diagnostic completeness

Matrix in `p0a/10_` **confirmed**. Classifications: **NOT_COLLECTED** / **NOT_EXPOSED** / **NOT_RENDERED** dominate. Impact often mirrors summary.

## 11 — Billing and Stripe operations

Counts from `getOverview()` drive incidents; Owner report of 4 webhooks / 7 drifts **not independently reproduced** — **OWNER_REPORTED** pending production. Semantic risk: cumulative counts vs open issues. **Owner:** Billing SaaS + CBE P0 (adjacent). **POPS:** presentation only.

## 12 — Vehicle telemetry and worker operations

`getWorkers()` vs queue metrics divergence documented P0A; still **CONFIRMED**. Vehicle IDs not on incident DTO (F15). Enrichment threshold alert (F14) without per-job drawer context (F16).

## 13 — Integration lifecycle

Stripe/DIMO partial monitoring in ops contract; HM/Smartcar/Voice/WhatsApp/Resend gaps — **PARTIAL** unchanged from P0A; HM P3B reviews merged on main (docs only for POPS).

## 14 — Infrastructure and observability

Resilience service feeds incidents and tab; backup/restore semantics in resilience DTO. ClickHouse optional — not ops-critical path in hub. No mutating probes executed.

## 15 — Runbook and Grafana

F04 **CONFIRMED_DEFECT**; AF15 non-link Grafana path; Tools panel config chips only (F05/F08 scenarios).

## 16 — Frontend navigation and state

`16_FRONTEND_NAVIGATION_STATE_AUDIT.md` content merged from sub-agent: F03, F02, F20, F06, F21, F26.

## 17 — Mobile and accessibility

Table `overflow-x-auto` **CODE_VERIFIED**; drawer uses shared `DetailDrawer` pattern. F24 sticky stack **NEEDS_RUNTIME**. Focus/restoration not audited beyond pattern library.

## 18 — Nine-locale localization

Hub DE-hardcoded; processing tab EN; severity enums English — violates 9-locale policy for new surfaces. DIMO/DI S4 panels localized.

## 19 — Security and authorization

Platform-admin routes behind master guards (P2B evidence cited P0A). Diagnostics omission may be **NOT_RENDERED** not authz. No weakening proposed.

## 20 — Performance and reliability

`loadContext` full snapshot each request; duplicate 60s polls; overview poll runs off-overview sections (POPS-P0B-AF18). N+1 not deeply profiled — **theoretical** risk on incident detail refetch.

## 21 — Production / main parity

| | SHA |
|---|-----|
| P0A production (historical) | `1f8e09136a367354eb57c309d3b20152e50e30f5` @ `20261207204716_v4994` |
| P0B audit baseline (`main`) | `6d84fec88…` |

**Main ahead of production** (P0A AF06) — still likely true; not re-SSH in P0B pass.