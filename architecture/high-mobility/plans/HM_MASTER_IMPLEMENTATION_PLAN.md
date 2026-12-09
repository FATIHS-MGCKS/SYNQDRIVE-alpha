# SYNQDRIVE — High Mobility Master Implementation Plan

**Version:** 1.0 — Owner decision baseline / candidate execution contract  
**Date:** 2026-12-09  
**Repository:** `FATIHS-MGCKS/SYNQDRIVE-alpha`  
**Proposed canonical path:** `architecture/high-mobility/plans/HM_MASTER_IMPLEMENTATION_PLAN.md`  
**Status:** `CANDIDATE_NOT_ADMITTED`  
**Owner decisions:** HM-OWN-01 … HM-OWN-36 approved in architecture planning; this plan's immutable content and execution admission are not yet approved.  
**Implementation / merge / production / provider authorization now:** `DENIED`  
**Language:** English normative engineering contract for Cursor Projects; Owner decisions preserve the agreed German-language intent.

## 0. Executive contract

Deliver a technically complete, secure High Mobility (HM) integration with one HM app, canonical vehicle onboarding, provider exclusivity, reliable current and historical telemetry, a unified Master Admin vehicle experience, and integration into the existing Billing authority. Certify the real application with official virtual HM vehicles on the existing SYNQDRIVE installation, using Stripe TEST. Do not construct a separate SYNQDRIVE sandbox or integrate deferred business intelligence modules. Prepare provider-neutral contracts for Smartcar without implementing Smartcar itself in this workstream.

Architecture decisions are approved; this document is the candidate execution contract. A separate docs-only plan review, immutable content pin, Owner admission and explicit phase-specific merge authorization are mandatory before any implementation. No action described here is an immediate execution permission. In particular no production SSH, configuration/flag changes, deployment, migration execution, provider credential use, simulator invocation, Stripe API mutation, or live vehicle operation is authorized by this document alone.

### 0.1 Verified baseline and limitations

- P0 audit PR [#2580](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2580) merged on 2026-12-09; merge `63064a4d841dac8a9d86eac1820323e053d9ef58`, PR HEAD `ab2f240feda25e75f02c46937166277ab024a59b`, admitted audit base `7d22e19dd29733bfeabced937f9135e99ea7e416`.
- GitHub observation during plan preparation: `main` resolved to `63064a4d841dac8a9d86eac1820323e053d9ef58`; four observed workflow runs on the P0 PR HEAD (registry, i18n, S4A PostgreSQL, Dashboard P2B.5) all reported success. This is not a claim that the historical independent HOLD records have been superseded or that each possible gate/job has been independently re-attested. Preserve actual merge and CI facts append-only; do not rewrite old HOLD snapshots.
- P0 contains 28 findings, two hypotheses, a partial public-provider contract pin, no production inspection, no credentialed HM execution and `NOT_SAFE_YET` for unattended simulator certification. Coverage remains `AUDIT_IN_PROGRESS`.
- The current `AUDIT_MANIFEST.md` and ledger still describe historical HOLD posture. Reconcile actual merge facts in a new closeout record, not by falsifying historical evidence. G10 debt `HM-GAP-CODE-VIEWS-001` remains tracked until the first applicable HM implementation PR updates ChangesView and ArchitekturView.
- Existing DIMO canonical registration, Vehicle Onboarding V2B contracts, Billing authority, and active Coordinator contract are the architectural baseline. HM canonical flag arm and production release state are not certified by P0. Existing Stripe TEST posture is documented, but actual runtime mode and release/configuration remain unverified. No assumption about an empty legacy HM cohort, available console scopes, actual free simulator limits, or ClickHouse schema compatibility is allowed.
- Refresh `origin/main`, open PRs, active admission records, required checks, registry and actual code on the plan branch. The snapshot above is reference evidence, not the admission pin. A changed baseline is not permission to rework unrelated modules.

## 1. Normative Owner Decision Register

All rows below are `OWNER_APPROVED` as architectural direction, not implementation authorization. These are the latest decisions; earlier proposals for DIMO+Smartcar, multi-app support, separate test VPS/stack, sandbox billing suppression and multiple registration entrypoints are superseded in the current scope. Preserve earlier evidence; record decision links and precise supersession in the module authority. Do not confuse these IDs with preexisting `VO-DEC-OWN-*`, `HM-DEC-P1-*`, Billing decisions, or P0 G10.

| ID | Approved contract |
|---|---|
| HM-OWN-01 | Provider matrix: DIMO, High Mobility and Smartcar as independent vehicle integrations. No provider combinations in current scope. |
| HM-OWN-02 | Retain existing canonical Vehicle Onboarding authority; complete its provider-specific paths. |
| HM-OWN-03 | One durable `Vehicle.id` for the vehicle, including a later controlled provider switch. Existing tenant transfer rules remain binding; no implied transfer redesign. |
| HM-OWN-04 | At most one active telemetry provider per vehicle. No simultaneous provider combinations. |
| HM-OWN-05 | Canonical activation only after provider-specific readiness passes under existing approved readiness policies. |
| HM-OWN-06 | Preserve the existing lifecycle outbox and single Billing authority. |
| HM-OWN-07 | Strictly distinguish provider disconnect, provider switch and registry offboarding. |
| HM-OWN-08 | Controlled retirement of `DIMO_PLUS_HM` and parallel HM registration; preserve historical identities/data. |
| HM-OWN-09 | Smartcar is a separate workstream; preserve future extensibility without implementing multi-provider combinations now. |
| HM-OWN-10 | **Option B:** one HM application configuration in use per deployment/environment, not a configurable multi-app product. Consolidate Health-APP and Telemetry-APP. Live and sandbox credentials must not be used together. No second application introduced without a new Owner decision. |
| HM-OWN-11 | Remove DIMO_PLUS_HM from active registration paths; retain identities, history and commercial records; controlled legacy treatment. |
| HM-OWN-12 | Repair relevant security, isolation and webhook defects, with regressions, before credentialed simulator tests. |
| HM-OWN-13 | Separate Fleet Clearance, provider connectivity and registry lifecycle; preserve existing onboarding/readiness contracts. |
| HM-OWN-14 | Secure telemetry receipt, normalization, current-state persistence, provenance and quality. |
| HM-OWN-15 | Defer downstream intelligence integrations until Rental redesign; findings remain traceable and open/deferred. |
| HM-OWN-16 | **Option C:** historical HM telemetry using existing ClickHouse; current state in existing PostgreSQL. No parallel storage infrastructure. |
| HM-OWN-17 | No independent SYNQDRIVE sandbox; use official provider simulators in the existing application. |
| HM-OWN-18 | Existing server, PostgreSQL, ClickHouse, Redis and workers only; no additional infrastructure. |
| HM-OWN-19 | Minimal safety contract: explicit provider environment, no inadvertent live calls, identity collisions or commercial side effects; reuse current safety mechanisms. |
| HM-OWN-20 | Use official free HM simulators within verified limits. No paid real vehicle activation. |
| HM-OWN-21 | Run normal canonical Billing with existing Stripe TEST; no separate billing implementation or suppression of normal activation events. |
| HM-OWN-22 | Functional E2E certification of registration, activation, telemetry, Billing, offboarding, retry and Stripe under real application conditions. |
| HM-OWN-23 | Respect Billing authority and concurrent workstreams; no competing implementations or uncoordinated edits. |
| HM-OWN-24 | Reuse existing provider-neutral telemetry/signal contracts; do not needlessly rewrite working DIMO paths. |
| HM-OWN-25 | Per-signal freshness, provenance, timestamps, deduplication, atomic processing and stale-event protection. |
| HM-OWN-26 | Existing PostgreSQL current state + ClickHouse history; no additional infrastructure or unauthorized backfill. |
| HM-OWN-27 | Minimal canonical connectivity for HM, without DIMO hardware-specific logic or deferred intelligence modules. |
| HM-OWN-28 | **Hybrid B+C:** Master Admin > Vehicles > Overview (provider-neutral canonical fleet), DIMO, High Mobility, Smartcar (provider-filtered views and provider-specific functions); reuse shared vehicle components. |
| HM-OWN-29 | **Single central entrypoint:** one registration dialog in the Vehicles area, entered from Overview only; provider choice then provider-specific steps. No alternate registration entrypoints in provider pages or Organizations. One backend authority. |
| HM-OWN-30 | Tenant isolation, provenance, retention, controlled deletion and historical telemetry attribution. |
| HM-OWN-31 | Account for all 28 findings by repair, validation, explicit deferral or approved supersession; no silent closure. |
| HM-OWN-32 | Verify official provider contracts for REST, OAuth, MQTT, webhooks, clearance, scopes and costs. |
| HM-OWN-33 | Mandatory PostgreSQL, ClickHouse, backend, frontend and E2E regressions; protect DIMO, Onboarding and Billing. |
| HM-OWN-34 | After plan admission, Cursor Projects may autonomously execute and merge explicitly authorized phases only after all governance gates pass. |
| HM-OWN-35 | Separate Owner approval for server access, deployment, productive migrations and credentialed simulator tests. No paid real provider activation. |
| HM-OWN-36 | Evidence-based certification, independent reviews, exact-HEAD CI, synchronized authorities; no premature `AUTHORITY_ACTIVE` promotion. |

### 1.1 Preexisting decisions to preserve

- `VO-DEC-OWN-3`: mandatory readiness; tire/brake deferral only under existing approved readiness profiles. Do not introduce a blanket waiver or require the first telemetry packet as a new activation rule unless the current binding profile requires it. Reconcile the actual profile with HM clearance semantics.
- `VO-DEC-OWN-4`: no automatic retroactive registration billing/backfill. `retroactiveAuthorized: true` for a normal lifecycle event's effective time is intentional; preserve its semantics.
- `VO-DEC-OWN-5B`: direct controlled production cutover without shadow soak; ten release gates, separate authorization for flag arm. Do not revive the superseded calendar soak or presume release approval.
- `VO-DEC-OWN-6`: existing inventory/repair policy; no unapproved bulk repair, legacy reassignment, deletion, or provider revocation.
- V2B-PR6 registration Billing single authority: `VehicleRegistryLifecycleOutboxProcessor`; `VEHICLE_REGISTRATION_CONVERGENCE_BILLING_SINGLE_RAIL` is deliberately not armable and not needed for this path. Do not fix by arming or weakening the guard.
- P0 G10 `ACCEPT_DOCS_ONLY_DEFERRAL`: close view debt on first applicable HM implementation PR.
- Reconcile `HM-DEC-P1-001..004`: explicit HM environment remains necessary but independent SYNQDRIVE sandbox requirement is rejected; provider pin retained and expanded; proposed suppression/mocking of normal activation Billing is superseded by HM-OWN-17..23; registry promotion remains blocked pending required production evidence and Module Authority Standard conditions.

## 2. Scope and authority boundaries

**In scope:** HM Core adapter, authentication, official contracts, eligibility/compatibility, clearance/consent, single-app configuration, MQTT and REST ingestion, webhook security, canonical vehicle activation and exclusive provider linkage, historical transition contract, minimal connectivity, PostgreSQL/ClickHouse data path, Master Admin vehicle overview/provider subviews/registration dialog, integration with existing commercial lifecycle, controlled simulator certification. Cross-module changes only to the minimal required contracts, with owning authority approval and explicit write scope.

**Out of scope:** Smartcar implementation/credentials/authentication/certification; any second simultaneous telemetry provider or combination; new manual-registration rail; separate sandbox instance/database/cache/worker/VPS/container stack; new infrastructure purchases; new downstream Trip Detection, Driving/Battery/Energy/Maintenance/Health Intelligence, or Rental functional redesign; duplicate billing authority; production deployment or flag arm during implementation; paid/real HM fleet operations; mass historical backfill; unapproved data repair; broad DIMO refactor; governance rule weakening. No automatic existing live vehicle migration, disconnect, or provider cost commitment. Smartcar subpage and selector may show a clearly disabled/unavailable state until its independent contract is implemented; never simulate working production support with fake data.

| Authority | Responsibility / boundary |
|---|---|
| High Mobility (Core) | Provider clients, provider mirrors, OAuth, eligibility, clearance, transport, validation, provider event identity and raw source evidence. No independent operational `Vehicle` creation or pricing rules. |
| Vehicle Onboarding / Registry (Core) | `Vehicle.id`, OnboardingCase, source claims, verification, org assignment, readiness, activation, provider links/consent history, switch and offboarding, transactional lifecycle outbox. |
| DIMO Integration (Core) | Existing DIMO APIs/transport, mirrors, hardware/permissions, functional behavior; read-only compatibility review except explicitly minimal required shared-contract delta. |
| Vehicle Device Connectivity / telemetry owning authorities (Core) | Canonical latest-state/telemetry semantics, source freshness, historical storage and minimal connectivity projection. Reuse existing authorities; no new parallel source of truth. |
| Billing (Core/platform) | Billable policy, quantity ledger, pricebook, subscription and Stripe sync. HM emits canonical registry facts only. |
| Organizations, IAM, Master Admin FEUX, i18n | Tenant/permission controls, authorized UI structure, localization and responsive behavior; no bypass of central contracts. |
| Rental / business intelligence | Remain consumers outside current implementation. No new HM consumer wiring or analytical conclusions. Core must not depend on Rental business services. |
| DSRG / platform / compliance | Deployment authorization, release safety, infrastructure and engineering compliance. |

### 2.1 Concurrent workstreams

Before each PR refresh active admissions and `origin/main`. In particular Billing P3–P7 (plan #2571 and subsequent admission), Master Dashboard, IAM, Vehicle Onboarding V2B cutover/legacy work, Master Admin FEUX and VDC may overlap shared schemas, API clients, UI routes, jobs, authority docs or ledger. Generate explicit path/symbol write sets and task ownership; confirm no overlaps with active owners, serialize shared changes, integrate via current contracts. Do not cherry-pick unrelated work, revert other agents' changes, modify their tests to fit HM, or edit Billing policy from HM. New external-scope defects become owning-workstream findings; block dependent HM phase if material. Shared append-only ledger/registry edits must preserve all concurrent history. Validate against refreshed main, not a frozen old worktree.

## 3. Target architecture and implementation invariants

### 3.1 Provider and environment matrix

| Configuration | Runtime eligibility |
|---|---|
| DIMO_ONLY | Existing supported path, preserve behavior. |
| HM_ONLY | One approved HM app and canonical HM registration. |
| SMARTCAR_ONLY | Target architecture; actual registration unavailable until separately implemented/admitted/certified. |
| DIMO_PLUS_HM | No new creation/link/activation. Existing cohorts subject to controlled legacy contract. |
| DIMO+Smartcar / HM+Smartcar / triple | Not allowed in current scope. |
| Providerless new registration | Remains unsupported under V2B manual retirement. A disconnected existing vehicle is not a new registration. |

One app in use, one active telemetry provider link per canonical vehicle. Existing historical links may remain inactive. Model exclusivity across providers and races in the canonical authority, not solely UI, app-level read-before-write or enum removal. Use existing source-claim locks/constraints and prove any required DB invariant/compatible upgrade. Provider-specific identifiers stay on provider mirrors/links, not as `Vehicle.id`. Do not invent VINs. Preserve verified/unverified/conflict provenance, and enforce cross-org and cross-environment duplicate handling without leaking another tenant's identity. A canonical physical identity is not authorization to adopt or merge another organization's vehicle. Existing transfer contracts remain unchanged.

HM has explicit `disabled`, `sandbox` and separately Owner-gated `live` operational posture (exact config representation to be finalized against code). Disabled/missing/unconfigured HM must not silently select live, start HM transport or mutate a provider; invalid or contradictory enabled configuration fails closed for HM. Do not unnecessarily stop unrelated DIMO/application functions when HM is disabled. A single HM app configuration serves only its selected environment. Never multiplex live and simulator credentials in the same HM deployment. The existing SYNQDRIVE instance may retain its real DIMO fleet. No global NODE_ENV-based assumption, no global mode flip to accommodate a test, and no new service instance.

Provider environment and app identity must be internally attributable on relevant mirrors, links, event keys and diagnostic evidence; choose minimum schema/metadata changes after audit. A simulator and a real record must not collide on VIN/external ID/message ID/delivery ID or write to each other's state. Do not expose a special simulator label in normal fleet UX. Technical integration diagnostics may report active provider environment and provenance without secrets.

### 3.2 Single HM adapter and security

Inventory all Health/Telemetry/legacy entrypoints, env keys, app credentials, routes, scheduling, persistence and dependents. Verify one app can deliver the approved HM scopes/data packs for the supported OEM/simulator contract; if not, stop and escalate with precise capability/cost constraints. Do not silently drop requested capabilities or add a second app. Preserve compatibility/migration evidence for old app records. Keep one shared OAuth token lifecycle, provider fleet client, stream transport/consumer path and webhook processing authority for the selected app. App credentials/private keys/certificates remain in existing secret management, never in UI, committed config, logs or evidence.

Pin provider documentation and schema hashes at immutable source versions where possible; distinguish public documented behavior, unverified console-only limits, observed simulator behavior, and untested live/OEM behavior. REST/MQTT/webhook environment, application ID, endpoints, scopes, consent, rate limits, retries, costs, clearance/revoke rules, simulator VIN formats and supported signal sets must be checked. Use official free simulator scopes only. Require verified environment routing and fail-closed guard at outgoing provider mutation boundaries, not only startup. No live Fleet Clearance, DELETE, package upgrade or billable API action in simulator work. Allow a sandbox revoke only for a specifically authorized test vehicle and matching app/tenant; protect existing org offboarding paths.

Verify current webhook contract against P0 pin: canonical `X-HM-Signature-256` HMAC-SHA256 over exact raw bytes, constant-time digest comparison, valid configured secret, `X-HM-Delivery`, documented nested envelope and event actions. No reserialized-body fallback, unsigned exception on reachable integration endpoints, or deprecated-signature downgrade. Malformed, wrong app/environment/tenant, unknown event and unknown vehicle handling must be explicit, bounded and tested; never create/link a Vehicle from an unsolicited webhook. Durable dedupe scoped to provider environment/app and verified delivery identity; same-ID altered content is not a legitimate retry. Handle in-flight duplicates, out-of-order state changes and crash recovery without repeating lifecycle facts. Persist inbox and domain processing coherently using transaction/retry pattern; acknowledge only according to verified provider semantics and durable processing state. MQTT broker/cert/topic namespace must match actual verified sandbox contract; do not assume topic substrings. Ensure replica ownership, reconnect, bounded retry/backoff, no event loss from marking an event completed before required writes, and no duplicated external effects. Respect existing distributed-worker leadership.

### 3.3 Canonical vehicle lifecycle

Provider discovery/eligibility → durable `VehicleOnboardingCase` → source claim + identity/tenant/entitlement validation → provider-specific readiness → existing canonical atomic activation → `Vehicle` ACTIVE + provider link/consent + lifecycle event in the same database transaction. No canonical `Vehicle` before activation. Provider mirrors may exist before activation but must not be treated as operational vehicle rows or billable quantities. Do not attach preactivation telemetry to a nonexistent canonical vehicle; retain only authorized provider-local evidence within retention policy.

HM eligibility, pricing/scopes, asynchronous clearance, connectivity, and registry states are separate dimensions. A clearance status or first MQTT packet alone cannot create a registry vehicle or billing event. Use existing readiness profiles and waiver policies. Failed/expired/cancelled case never activates; resume through the existing case lifecycle and owner scope. Revalidate claims and readiness in activation transaction. Same idempotency key and payload returns the same committed result; conflicting payload/claim rejects. Prove concurrent activation, lock ordering and rollback behavior against real PostgreSQL. Do not rely on provider-native ID as canonical identity.

`VEHICLE_ACTIVATED` and `VEHICLE_OFFBOARDED` remain canonical outbox events with actual event times, existing versioning and idempotency semantics. No direct parallel Billing hook from HM, no vehicle-create endpoint that bypasses case authority, no second activation on retry. Offboarding deactivates operational registry via canonical service and preserves historical data. Provider disconnect changes connectivity/consent/link as authorized; does not automatically delete, offboard, or change quantities outside existing Billing policy. Reconnect same valid vehicle only through authorized canonical lifecycle.

Provider switching within the same tenant preserves `Vehicle.id`, historical links and event-time attribution. Validate target consent/eligibility and conflicts before switch; no simultaneous active telemetry links even during failure or retries. Use resumable workflow with explicit pending/retry/reconciliation state for external operations; external provider calls are not part of a SQL atomic transaction. Commit link transition atomically under existing claim/vehicle locks; fence stale incoming messages; keep registry identity and avoid synthetic offboard/re-register events or duplicate Billing quantity. If switching cannot be proven within the existing contract, block that operation and escalate rather than implementing a destructive shortcut. Smartcar runtime switches remain disabled until separately certified. Existing cross-tenant transfer authority unchanged.

### 3.4 Legacy retirement / migration

Read-only repository inventory of enum values, DB models/constraints, writers, readers, UI clients, scheduled jobs, migrations, historical records and billing/consent paths. No production query before P8 authorization. Characterize existing active cohort and classify at approved read-only preflight: DIMO only, HM only, dual-link, inactive/historical, unresolved conflict. Prepare additive/compatible schema and code migration with dry-run, row counts, preserved `Vehicle.id`, foreign keys, effective time, history, invoice/quantity ledger evidence and rollback/forward recovery. Enforce no new combination; do not silently select survivor for legacy dual-linked vehicles, revoke their provider permission or rewrite historical provider attribution. Proposed cohort disposition requires explicit Owner approval at P8 if any affected production rows exist. Historical `DIMO_PLUS_HM` enum/literal may remain readable for audit/migration until safe retirement; success is no active creation/operational dual-source path and controlled disposition, not grep zero at expense of evidence. If production compatibility requires staged destructive retirement, leave inert compatibility reader and track separate owner-gated removal.

### 3.5 Telemetry foundation and storage

Reuse existing canonical VLS/signal definitions and historical ClickHouse implementation where compatible. Design minimal schema/adapter extension after inspecting actual `vehicle_latest_states`, HM tables, ClickHouse DDL/write/read paths and retention. Provider-specific mirrors may remain evidence, never independent canonical latest authority. Do not invent a duplicate generic telemetry platform. No DIMO producer/consumer semantic regression.

Normalized observation contract must capture authoritative vehicle/tenant/link context, provider and environment, native app/reference/message identity, schema version, signal ID, typed value/unit, source timestamp (unknown if absent), receipt and processing time, and quality/provenance/consent. Map only verified supported signals; absent/null/unknown differs from numeric zero, false and unsupported. Validate coordinate, numeric/unit and enum ranges; retain allowed native evidence for debugging. Do not invent observed timestamps from receipt time; label inferred values explicitly. Use per-signal freshness and stable ordering, deterministic tie/conflict rules and monotonic latest-state update under concurrency. Partial signal-group messages must not erase unrelated values or overwrite newer values. Preserve source/receipt distinction, valid historical late observations, and do not treat successful poll as fresh evidence. Reject/quarantine ambiguous binding or stale link ownership; use event-time tenant/link attribution and existing transfer policy; never map old messages to current tenant simply from VIN.

Persist durable accepted event/dedupe state and canonical latest writes coherently in PostgreSQL. ClickHouse is existing historical store; use durable handoff/outbox/retry and idempotent logical writes consistent with its actual engine/deduplication behavior. No claim of atomic cross-database commit: explicitly test partial failures, crash between write/ack, retries/restart and reconciliation. Define completion and retryable states; do not drop a valid observation if a log write succeeds but projection fails. Data retention, access and deletion must cover PostgreSQL, ClickHouse, logs, queues and caches; derive scope and periods from existing approved policies and current provider/legal contracts (180-day historical TTL is documented for DIMO, not automatically a new HM entitlement). Where a policy choice is unresolved, restrict retention to approved scope and escalate before real writes. No bulk historical import. Persist authorized simulator history via normal path. Never expose private location data across tenants or in generic logs.

Minimal HM connectivity projection: link validity/consent, clearance, source/receive timestamps, freshness, known/unknown connectivity, coverage/availability. No DIMO-only physical OBD episodes, hardware requirements or new Trip FSM. Separate delayed first data from invalid authorization. Keep unknown rather than fabricate connected/disconnected status. Use existing VDC boundaries and update only required shared contracts; no deferred module invocation or new alerts unless required and approved by owning authority.

### 3.6 Master Admin UI contract

```
Master Admin
  Vehicles
    Overview        # canonical fleet across supported providers; common filters/detail/lifecycle
    DIMO            # DIMO-filtered fleet and existing provider-specific operations/diagnostics
    High Mobility   # HM-filtered fleet + compatibility/eligibility/clearance/stream diagnostics
    Smartcar        # reserved navigation; honest disabled/not available until separate workstream
```

Only `Vehicles > Overview` exposes a new-vehicle registration action. One shared dialog/wizard with provider choice first, then provider-specific flow and common case/readiness/activation contract. DIMO path retains candidate, permission and hardware checks where applicable. HM path covers VIN/eligibility, approved package/scopes/cost visibility, clearance, durable pending state and canonical completion. Smartcar choice stays unavailable until implemented. Shared org/product/stammdaten/identity/entitlements validation and error/resume handling; do not create multiple independent forms/services. No alternate registration action or hidden legacy API bypass from Organizations, provider screens, or direct route. Provider pages may expose permitted technical diagnosis and existing-vehicle management, but cannot create/activate an operational vehicle independently. Preserve authorized existing DIMO workflows through central entrypoint; moving entrypoints must not silently remove required functionality.

Overview distinguishes canonical registry from provider-native candidates; don't count a provider mirror as registered or billable. Provider pages show scoped data only, provider-specific details, readiness/clearance/transport, and safe existing-vehicle operations subject to the canonical authority. Remove Health/Telemetry split tabs/filters and combination UI; preserve old deep links with safe route redirect or explicit retired response. Use Master Admin navigation rules, responsive layout, loading/error/empty states, keyboard/a11y, authorization and nine-locale i18n. No new simulator-specific UI or badges on normal fleet rows. No fabricated Smartcar inventory/status. Technical HM diagnostics can display provider environment, last accepted message, failures, retries and provenance, redacting sensitive data. Test mobile navigation and browser back/forward. Any unrelated Master Admin redesign is out of scope.

### 3.7 Commercial integration and minimal simulator safety

Reuse existing server/application, databases, Redis and workers. Disposable developer/CI databases/fixtures may be used for ordinary non-credentialed automated tests as required by repository governance; this is not a separate permanent SYNQDRIVE sandbox product. No additional VPS, persistent stack, custom simulator UI or billing engine. Use official virtual vehicles only for separately authorized credentialed testing.

Before any simulator operation on the current server: verify actual release/configuration without printing secrets, Stripe runtime `TEST` using existing canonical key/mode guard, exact HM sandbox app/endpoints/credentials, approved no-cost scope, current HM live dependency/cohort, allowed test org/case/VIN/provider ref, existing data collisions, queue/outbox scope, migrations/rollback prerequisites, and unrelated side effects (emails/SMS/WhatsApp, webhooks, notifications, worker jobs). Reuse existing authorization and tenancy. Prefer a dedicated test organization inside the same application (not infrastructure); make a bounded allowlist or equivalent minimal scope fence for credentialed test writes, synthetic identities and cleanup. Do not assume one owner implies no real tenant data. Do not run if live HM relies on the same app, Stripe is LIVE/unknown, provider limits/costs cannot be proven, existing real data may be touched, or scope isolation cannot be guaranteed. Escalate with evidence instead of adding infrastructure or silently changing global modes. Do not flip Stripe from LIVE to TEST as part of this workstream. No production keys in fixtures. No real notifications or unintended external effects from test scope; use approved non-production recipients/no-op pathways where necessary.

Regular Billing runs on canonical lifecycle events, with existing pricebook, quantities, entitlements, subscription/outbox and Stripe TEST. Full-price test invoices are valid; 100% discount is an optional additional test, never a payment/side-effect safety guard. Reuse `StripeEnvironmentService`, existing `BillingStripeMode` and catalog mapping/reconciliation. Preserve event-time logic, no unauthorized backfill. Certify only the behavior supported by the independently admitted Billing version; if P3–P7 changes are required, wait for their owning workstream's certified merge/release. No simultaneous Stripe mode changes, live payments, separate sandbox Billing branch or false claims of reconciliation. Test artifacts remain traceable; cleanup via approved normal lifecycle, no destructive history wipe or broad DB reset.

## 4. Phase execution contracts

The sequence below supersedes the proposed P0 roadmap, not historical evidence. Phase numbering is normative for this plan; preserve earlier findings' originally proposed phase pointers and add an explicit new disposition mapping. Each phase may be split into bounded PRs. The Coordinator owns the dependency DAG, file/symbol write sets and integration. No runtime work until the plan and admission are merged with explicit authorization. Each phase exit requires the global gates in §7 and its phase-specific gates, with actual merged SHAs verified. All tests requiring real credentials or writes to the existing server are deferred to the separately authorized P8 operational stage. Earlier tests use verified fixtures, disposable test data and real test databases, not live systems.

### HM-P1 — Contract seal and architecture authority reconciliation (documentation first)

**Prerequisite:** P0 merged, candidate plan admitted. **Writes:** HM authority, minimal related VO/VDC/Master Admin/Billing/platform authority docs via coordinated ownership; evidence/graph/ledger, no runtime. **Purpose:** remove contractual ambiguity before code.

Deliver:

1. Refresh baseline; append P0 actual merge/CI evidence, keep historical HOLDs and track G10. Enumerate actual active HM routes/writers/readers/jobs, schema/migrations/flags, existing contract tests, FE registration entrypoints, ClickHouse schema/writer and provider-link constraints. Record precise current findings and delta since audited baseline; no production inspection.
2. Pin public provider contracts from `docs.high-mobility.com`, `high-mobility.com` and official OpenAPI sources. Record source URL, retrieval date/version, immutable hash where applicable, relevant schema and exact claim/limitations. Resolve commercial and scope rules, free simulator limits, app feasibility, credentials/REST/MQTT/webhook environment, consent, clearance/status and rate/retry rules. Console-only evidence requires redacted Owner-provided artifacts or separate authorized access; do not guess. Unresolved contract blocks affected implementation/certification; escalate to Owner if necessary. No paid plan/app change or credentialed call.
3. Produce normative contracts for single app/config validation, inbound/outbound event identity, canonical onboarding/provider exclusivity/switch, controlled legacy migration, normalized signal and persistence, minimal connectivity, vehicle UI, test scope and Billing integration. Reconcile all 36 decisions, earlier HM-P1 proposals, approved VO decisions and relevant other authorities. Specify exact DB constraints, event schemas, API compatibility, config migration, rollout and rollback rules from actual repository. No new Owner-level product decisions by agent.
4. Produce cross-workstream dependency and write-scope matrix, exact CI/harness inventory, test fixture plan, release compatibility matrix and finding disposition register. Verify no open contradictory decisions or unowned writes. Explicitly identify P8 prerequisites, including existing live HM cohort unknown and Stripe TEST unverified.

**Exit P1:** `P1_CONTRACTS_SEALED` only when applicable contracts verified and reviewed, all 36 decisions mapped, all 28 findings accounted for, required gate and authority paths confirmed, no unresolved blocking contract ambiguity for next phase. Graph and central registry validators pass. Do not equate public docs pin with simulator/live parity.

### HM-P2 — Unified HM app, transport and security

**Prerequisite:** P1 sealed. **Primary writes:** HM config/clients/auth/fleet/eligibility/stream/webhooks, narrowly scoped schema/inbox and worker changes; org-offboarding guard with owner coordination. **Non-goals:** canonical activation cutover, historical telemetry downstream wiring, UI redesign, production config.

Deliver:

- Single app configuration, shared auth/token and Fleet REST client; remove independent runtime Health/Telemetry app selection and duplicate active transports with explicit compatibility for legacy rows/config migration. Reject contradictory enabled configs; disabled is safe, missing is not live. Validate outbound endpoint and environment on every mutation. Do not change global DIMO or Stripe runtime.
- MQTT connection lifecycle and leadership/reconnect, verified topic/identity/sandbox route, bounded retries, delivery acknowledgement and diagnostics; no multiple consumers of the same role without correct ownership/fencing. Preserve approved provider-specific health/telemetry scopes in same app.
- Strict webhook signature/raw-body check; current nested payload/action parser, trusted app/environment scope, durable idempotency/replay and out-of-order handling, tenant/vehicle ownership guard and safe logging. Retire legacy path or route it through same verified authority; never allow downgrade. No unsolicited vehicle creation.
- Enforce no live provider effects during simulator operation; protect DELETE/offboarding. Reuse existing Stripe/tenant checks at relevant guarded test boundary; no suppression of legitimate outbox events or new billing rules.
- Add migration/upgrade fixtures and mandatory negative contract regression suites. Preserve legacy historical app identifiers/readers if required. Close G10 view debt in first applicable implementation PR (coordinated minimal entries, not premature UI rewrite).

**Exit P2:** P2-A configuration/transport/auth contract tests; P2-B signature, parsing, duplicate/reorder and real PostgreSQL transactional inbox tests; P2-C no-outbound-live/tenant boundary/worker recovery proof; P2-D upgrade and compatibility proof. No credentialed tests yet. Findings F-001, 002, 008, 009, 014, 016, 017, 025–028 addressed in applicable repository scope; shared-server operational proof still pending P8. Mandatory review by independent technical and security reviewer(s), no unresolved high/critical issue.

### HM-P3 — Canonical Vehicle Onboarding, exclusivity and legacy retirement

**Prerequisite:** P2 merged. **Primary writes:** existing VO case/activation/readiness/provider-link authority, HM registration services, required DB constraints/migrations, minimal organization/provider lifecycle changes; shared FE client compatibility only where required. **Non-goals:** new onboarding engine, providerless registration, Billing policy changes, destructive production migration, flag arm.

Deliver:

- All active HM registration routes delegate to canonical case/readiness/activation; characterize/remove bypasses and parallel billing hooks. Preserve existing DIMO registration semantics, idempotency and approved readiness. HM clearance pending resumes case rather than creating ACTIVE prematurely. No new DIMO_PLUS_HM, no alternate API bypass.
- Race-safe exclusive provider/link invariant; verify source claim, verified VIN conflict resolution, tenant isolation and provider environment provenance under transactions. Upgrade constraints safely for known/historical/unknown cohorts; no automatic destructive fixes. Controlled provider switch contract and minimum implementation for supported DIMO/HM where possible, with resumable failure handling and same Vehicle.id; no unapproved external calls. Smartcar adapters remain separate.
- Distinguish provider disconnect, reconnect, switch, canonical offboard, archive and existing transfer policy. Maintain link/consent history and effective time. Canonical lifecycle event dispatch is one rail; do not arm the fatal `BILLING_SINGLE_RAIL` flag. No backfill.
- Enumerate all remaining `DIMO_PLUS_HM` runtime references and retire all active creation/operational dual-source paths in candidate. Preserve historical reader/migration where needed. Define production cohort read-only query and dry-run plan, row invariants and recovery; execution denied until P8. If safe code release depends on unresolved existing cohort, mark deployment blocked and preserve compatibility rather than silently choose survivor.
- Reuse and extend V2B PostgreSQL/HTTP/harness scenarios, source claim race, rollback, duplicate lifecycle, no duplicate billing, actor permissions. Prepare direct cutover gates per VO-DEC-OWN-5B without actual flag changes.

**Exit P3:** P3-A canonical HM activation passes PG/HTTP (including failure, pending and retries); P3-B concurrent exclusivity/cross-tenant and identity tests; P3-C disconnect/switch/offboard preserve identity/history and single outbox; P3-D legacy upgrade/rollback fixture proves safe candidate and production prerequisites explicit; P3-E DIMO and V2B regression suites pass. No active legacy registration writer in target path, no new combinations. F-006 repaired in candidate with cutover proof pending, F-015 validated intentional behavior, F-023 remains P8 gate. Any flag-off legacy production path must be tracked as not yet retired operationally, not falsely closed.

### HM-P4 — Canonical telemetry and existing PostgreSQL/ClickHouse

**Prerequisite:** P3 merged. **Primary writes:** HM ingestion/normalization and owning canonical telemetry contracts, existing VLS and ClickHouse writer/DDL/read compatibility, required database migration/outbox/retention integration. Coordinate DIMO/VDC shared code changes. **Non-goals:** new infrastructure, historical backfill, business intelligence modules.

Deliver:

- Versioned normalization against pinned HM schemas; reuse existing signal definitions/units. Preserve partial updates, unknown values and provider/time provenance. Resolve canonical identity via authorized active link and event-time attribution, not global VIN alone.
- Correct current state projection using existing canonical PostgreSQL authority and per-signal ordering; preserve provider mirror history/evidence as applicable. Durable idempotent ingestion and historical write handoff; bounded retry/reconciliation, observability and retention. Use existing ClickHouse instance and compatible DDL/reader contract. No pretend distributed SQL transaction.
- Tests with actual PostgreSQL and actual ClickHouse test engine (disposable CI/local resources, not new permanent stack) for duplicate/reordered/partial messages, same timestamp ties, unknown timestamp, unit/unsupported signal handling, stale links, cross-org leakage, partial DB failure, restart/replay, idempotent logical history and preservation of DIMO snapshot queries. Backpressure/load evidence with representative fixtures, no arbitrary throughput promises.
- Document data volume, approved retention/deletion policy, access rules, event-time attribution, source version, historical schema/TTL and no bulk import. If new retention policy needed, stop before real writes until Owner/authority resolution.

**Exit P4:** P4-A mapping/quality tests; P4-B PostgreSQL concurrency and persistence; P4-C ClickHouse real-engine schema/history/retry/regression; P4-D tenant/retention/delete semantics; P4-E DIMO unchanged tests. F-005 repository repair certified, actual historical stream proof pending P8. No HM wiring to deferred modules.

### HM-P5 — Minimal connectivity and downstream boundary

**Prerequisite:** P4 merged. **Primary writes:** HM operational connectivity, existing VDC/vehicle projection contract and minimum diagnostic read paths. **Non-goals:** DIMO hardware behavior redesign, new Trip/Driving/Battery/Energy/Maintenance/Health Intelligence.

Deliver:

- Expose minimal provider-neutral HM connection status, clearance, consent, link validity, coverage, observed/received freshness and known/unknown semantics. Reuse VDC models without fake hardware episodes or DIMO inference. Keep registry lifecycle independent; prove pending clearance, delayed first signal, revoked consent, stale and reconnect cases.
- Ensure no new intelligence consumer invocation, trip generation, DIMO segments, or Rental analytical conclusions. Classify F-004 and F-011 `DEFERRED_BY_OWNER_SCOPE`, with original severity/evidence retained, explicit future Rental redesign dependency and reopen trigger. Keep existing DIMO consumers unaffected. Confirm F-010 minimal connectivity contract repaired without pretending full provider equivalence.
- Cross-authority and data ownership review; preserve future provider extension ports, no Smartcar implementation.

**Exit P5:** connectivity unit/PG/API regressions, negative downstream-side-effect tests, DIMO parity, explicit deferral evidence. No new business module dependencies. F-010 repository fix in scope; F-004/F-011 intentionally open/deferred.

### HM-P6 — Unified Master Admin Vehicles and central registration

**Prerequisite:** P3/P5 merged (read-only design/component tests may be parallel if disjoint). **Primary writes:** Master Admin navigation and Vehicles overview/subpages, shared registration dialog, HM view/API client, i18n and UI tests; backend UI read APIs only within approved authority boundary. **Non-goals:** broader Master Admin redesign or live Smartcar UI.

Deliver:

- Vehicles > Overview / DIMO / High Mobility / Smartcar; canonical overview and provider-filtered views with shared components. HM one app, unified compatibility and fleet/stream/diagnostics surfaces, no active Health/Telemetry split or combination. DIMO existing allowed actions preserved in correct place. Smartcar reserved/disabled, with no fake connectivity or registrations.
- Overview only: one new-vehicle action, provider selection, modular DIMO/HM flow, existing canonical case/resume/validation and result. Remove alternate registration entrypoints and legacy shortcuts; safe handling of bookmarked/deep links. No new API that creates operational vehicles outside canonical authority. Exact navigation design under FEUX and active sidebar contract.
- Technical environment diagnostics, not simulator markings in ordinary fleet. Redact sensitive details. Server-side auth/RBAC/MFA and tenant boundaries; role-negative tests. Preserve responsive and browser back/forward behavior, keyboard/accessibility, error/loading/empty states, all nine locales, no new hardcoded-copy debt. G10 debt already closed in first applicable PR, verify both Code views accurately reflect changes.

**Exit P6:** Vitest component/state tests, Playwright desktop/tablet/mobile route and dialog E2E, provider filter/unknown states, no alternate registration action or direct-route bypass, API permission/tenancy tests, i18n and FEUX gates, DIMO UI regression. F-018 addressed by technical diagnostic environment (normal fleet has no special badges); F-019/020 repaired, F-024 audit inventory verified; F-017 legacy UI references retired. Smartcar runtime readiness remains explicitly not claimed.

### HM-P7 — Commercial integration and repository certification

**Prerequisite:** P2–P6 merged and applicable Billing owning-workstream contracts certified on main; dependency on required Billing P3–P7 fixes must be checked, not assumed. **Writes:** HM integration tests/runbooks/evidence, minimal approved contract wiring; any Billing-policy defect handed to Billing authority. **No production access or credentials.**

Deliver:

- Test canonical lifecycle outbox, quantity ledger and existing commercial pipeline end-to-end using real disposable PostgreSQL and repository's supported Stripe fixtures/test harness. Prove activation charges quantity once under existing billable policy, disconnect/switch no duplicate or unauthorized event, offboard correct event, retries and effective-time semantics, invoice/pricebook/mode reconciliation. Test tiered pricing, normal discount, failed payment, period change according to certified Billing contract; do not invent rules or modify Billing ownership. Credentialed Stripe TEST and HM simulator calls are not authorized in P7 by this plan; prepare real-provider harness with opt-in owner gate and offline contract fixtures. Explicitly distinguish fixture pass from real integration pass.
- Complete permanent CI coverage for all P2–P6 contracts; reuse V2B and existing DB safety gates; prove tests reject harness misuse and live endpoints. Real PostgreSQL/ClickHouse and Playwright required; in-memory-only tests do not replace them. Add mandatory workflow integration without disabling existing checks; test harnesses must fail if expected suite is skipped or zero tests run.
- Assemble release candidate evidence, exact HEAD CI and independent architecture/technical/security review, graph/registry validation, all findings dispositions and operational checklist. Reconcile actual merges, immutable plan and evidence ledger. P7 may prepare docs/runbooks for P8 only.

**Exit P7:** `REPOSITORY_CERTIFIED_RELEASE_READY_AWAITING_OWNER_AUTHORIZATION` only if all repository gates pass and no blocking dependency. F-013 harness implemented/CI offline gates proven, real credentialed proof still OPEN until authorized P8; F-007 repository safety and commercial path tested, runtime Stripe/HM mode evidence pending P8. Never report `HM_SANDBOX_CERTIFIED` yet.

### HM-P8 — Owner-gated operational readiness and simulator certification

**Prerequisite:** P7 exit, required Billing and VO release dependencies, explicit separate Owner instructions. **Merge authority is not server authority.** P8-A may prepare docs-only artifacts under approved admission, but no server access. P8-B/C/D each require applicable current-task authorization and DSRG controls. No paid live HM operations at any point in this plan.

**P8-A — read-only preflight plan:** define exact release SHA/delta, migration dry-run/backup/rollback, config transition from old app keys, affected modules, immutable test org/cases/VIN scope, credentials redaction, side-effect allowlist, cleanup, stop conditions, and reporting. Use VO-DEC-OWN-5B ten release gates and verify actual V2B prerequisites, including F-023. Identify whether unrelated commits on main are coupled to deployment (Billing/IAM/Dashboard etc.); block unapproved coupled release. No claim current production verified.

**P8-B — separately approved read-only server audit:** inspect actual deployed revision, replicas/leadership/workers, current environment/mode without secrets, DB/ClickHouse schemas/retention, current HM app/active links/legacy cohort and live dependencies, actual Stripe TEST, test tenant safety, migration plan and dry-run feasibility, unrelated pending releases. Do not write, restart, mutate, replay queues or invoke provider calls. If actual live HM cohort or legacy conflict exists, obtain explicit Owner disposition; if Stripe LIVE/unknown or simulator scope unsafe, HOLD. This closes F-012 only with recorded evidence; update F-023 only per existing VO ten gates. Do not conflate audit with deployment.

**P8-C — separately approved controlled release:** exact SHA and authorized release delta, compatible DB migration plan, backups/forward recovery, configuration and flags with DSRG and VO approvals, no forced live activation or automatic legacy revocation. Verify before/after health, existing DIMO, Redis leadership/replicas, schema migration state, no data leakage, and Billing dependency readiness. If any production compatibility issue or mandatory release gate fails, abort/rollback per approved runbook. Do not automatically deploy latest main merely because code merged. Preserve older safe runtime when migration cannot be done without Owner decision. No provider credentialed simulator mutation until P8-D authorized.

**P8-D — separately approved bounded real simulator E2E:** use official free virtual HM vehicles only in existing app with exact authorized scope, one configured sandbox app and verified Stripe TEST. Use test organization within same application where feasible, no dedicated infrastructure or simulator UI. Test provider authentication, eligibility, clearance (where simulator supports it), MQTT/REST, verified webhook/dedupe, canonical activation and history, Billing/Stripe TEST, disconnect/reconnect/offboard, retry/restart where approved, current/ historical state reconciliation. Verify no paid HM actions or Stripe LIVE, no real fleet mutations, no unintended messaging. Test cleanup with approved normal lifecycle; preserve necessary evidence, no destructive history wipe. If official simulator cannot exercise an OEM feature, record `NOT_SUPPORTED_BY_SIMULATOR` with contract evidence and retain limitation; never fabricate or declare live OEM parity. Provider switch between HM and DIMO/Smartcar cannot be assumed real-testable with free HM virtual VINs; certify fixture/PG contract and separately report any untested credentialed combination. Smartcar E2E remains its own workstream.

**P8 exit vocabulary:**

- `HOLD` — missing permission, actual configuration unsafe, provider contract/limits unknown, legacy cohort unresolved, Billing/release dependency not met or failed mandatory gate.
- `RELEASE_READY_AWAITING_OWNER_AUTHORIZATION` — repository certified, no operational work authorized.
- `DEPLOYED_AWAITING_SIMULATOR_CERTIFICATION` — authorized release verified; actual simulator run pending.
- `HM_SIMULATOR_CERTIFIED_WITHIN_DECLARED_SCOPE` — all applicable mandatory real tests and safety evidence pass; exact unsupported/unexecuted live OEM cases and deferred downstream findings remain explicit. Does not certify Smartcar or paid HM live.
- `AUTHORITY_ACTIVE` only if all existing Module Authority Standard conditions including applicable production evidence and separate governance decision are met. P8 completion does not automatically promote registry coverage.

## 5. Complete P0 findings disposition matrix

Historical register remains append-only or versioned according to authority rules; preserve IDs, severity, epistemic classifications and original evidence. The following is a target disposition, not a declaration of closure. Track `OPEN`, `REPOSITORY_REPAIRED_OPERATIONAL_PENDING`, `VERIFIED_CLOSED`, `VALIDATED_INTENDED`, `DEFERRED_BY_OWNER_SCOPE`, `SUPERSEDED_BY_OWNER_DECISION`, or `EVIDENCE_GAP` with exact evidence. An intentional deferral is not a pass of a technical test.

| Finding | Original summary / severity | Target phase and closure contract |
|---|---|---|
| HM-F-001 | Missing env defaults live / CRIT | P2 explicit disabled/sandbox/live config and no implicit live. P8 verify actual selected environment. |
| HM-F-002 | No guard against sandbox credentials on shared DB / HIGH | P2/P3/P7/P8 replace proposed infrastructure separation with approved same-app scoped safety: provenance, no identity collision, tenant/event fences, exact environment, preflight and no live effects. Owner-approved design supersedes separate-stack remedy, not safety finding; operational proof required. |
| HM-F-003 | Incomplete pricing/activation public contract pin / GAP | P1 complete documented contract, verify free limits and app/cost scope; P8 actual console/simulator evidence where needed. Unknown commercial scope blocks mutation. |
| HM-F-004 | Stub-only downstream routing / HIGH | P5 `DEFERRED_BY_OWNER_SCOPE` per OWN-15; core persistence only, no consumer wiring, future Rental redesign reopen trigger. |
| HM-F-005 | No HM historical ClickHouse mirror / MED | P4 existing ClickHouse integration with real-engine tests, P8 real observations and retention proof. |
| HM-F-006 | HM canonical flag OFF, parallel registration / MED | P3 candidate canonical path and retirement; P8 actual authorized cutover and legacy reachability proof. |
| HM-F-007 | Simulator billing side effects / HIGH | P2/P7/P8 use normal outbox and Stripe TEST, test org/scope, verified no live effects. Prior suppression proposal superseded. Preserve event-time `retroactiveAuthorized`; no backfill. |
| HM-F-008 | Nonprod unsigned webhook acceptance / HIGH | P2 fail closed for reachable endpoint, raw body negative tests. |
| HM-F-009 | Two app containers / MED | P1 prove one-app feasibility; P2 consolidate, P6 UI, P8 verify selected single app. |
| HM-F-010 | DIMO-centric VDC / MED | P5 minimal HM projection with truthful unknown status, no hardware imitation. |
| HM-F-011 | No HM Trip FSM feed / HIGH | P5 `DEFERRED_BY_OWNER_SCOPE` per OWN-15; preserve severity and future reopen trigger. |
| HM-F-012 | No production audit / GAP | P8-B owner-gated read-only evidence only; remain open until performed. |
| HM-F-013 | No credentialed automated simulator test / HIGH | P7 add guarded harness/CI, P8-D authorized actual run, record supported limits; no credentials in routine CI by default. |
| HM-F-014 | Live fleet DELETE via org offboarding flag / HIGH | P2 outbound mode/scope guard, P3 correct lifecycle, P8 verify zero live calls. No unrelated org-offboarding redesign. |
| HM-F-015 | Fatal billing single-rail flag / MED | P1/P3 `VALIDATED_INTENDED` if actual VO-PR6 contract confirmed; document/negative tests, no enabling/weakening or unnecessary removal. |
| HM-F-016 | MQTT host not env coupled / MED | P2 validate broker/certs/topics against pinned environment contract; P8 actual simulator receipt. |
| HM-F-017 | Legacy webhook routes health only / LOW | P2 unify or retire safely; P6 remove legacy UI; test all retained routes. |
| HM-F-018 | No environment indicator / LOW | P6 technical integration diagnostic evidence; normal vehicle rows intentionally unmarked by Owner decision. No simulator UI. |
| HM-F-019 | Nine-locale debt / MED | P6 relevant UI copy localized, no new debt; remaining unrelated debt explicitly tracked. |
| HM-F-020 | No HM FE unit tests / LOW | P6 Vitest/Playwright regression and permanent CI in P7. |
| HM-F-021 | Registry not started / MED | P0 closed by merged registry transition to AUDIT_IN_PROGRESS; P1 verify and reconcile actual merge, no promotion. |
| HM-F-022 | MQTT/stream schemas not pinned / GAP | P1 verify official schemas/versions and scope, P2 fixtures; P8 empirical evidence. |
| HM-F-023 | V2B PR9A readiness not executed / MED | P1 recheck baseline; P8-B/C ten release gates, actual current evidence; no invented completion. |
| HM-F-024 | Census historical noise / LOW | P0 mitigated curated inventory; P1/P6 verify active runtime inventory and maintain evidence. |
| HM-F-025 | Wrong signature header / HIGH | P2 current `X-HM-Signature-256` raw-byte verification, negative legacy tests. |
| HM-F-026 | No replay/delivery protection / HIGH | P2 durable scoped delivery dedupe/retry/concurrency/altered-payload evidence. |
| HM-F-027 | Flat legacy payload vs nested schema / HIGH | P2 current pinned event decoder and state transitions, malformed/unknown cases; P8 actual webhook if supported. |
| HM-F-028 | Missing webhook regression tests / MED | P2 add regression tests concurrently with fix; P7 required permanent gates. |

Hypotheses: HM-H-001 verify actual MQTT namespace from official app configuration and authorized simulator evidence; no substring assumption. HM-H-002 verify actual deployment environment only under P8-B read-only authorization. Never turn either hypothesis into a confirmed fact without evidence.

## 6. Mandatory acceptance matrix

These IDs are minimum acceptance scenarios, not invented existing test names. P1 must map each to exact test path, command, CI job, phase, fixture/evidence and owning authority, and add necessary tests. Use all applicable existing required checks and exact-HEAD evidence. `PASS_FIXTURE` is not `PASS_CREDENTIALED`; skipped/zero test run is not PASS. A mandatory real-server case belongs to P8, not earlier PR merge gates; a mandatory repository test must pass before its phase merges. Unsupported simulator features must be explicitly classified and must not hide a failed mandatory repository contract.

| ID | Scenario / required result | Phase |
|---|---|---|
| CT-01 | Pinned provider API, schema, cost and scopes; one-app contract feasible; unknowns block affected operations | P1 |
| CT-02 | All 36 Owner decisions, all 28 findings, existing VO and Billing invariants mapped; no governance conflict | P1 |
| SE-01 | Missing/disabled HM does not default live; contradictory config fails closed for HM; DIMO unaffected | P2 |
| SE-02 | Invalid endpoints/cert/topic/env, live mutation attempts from sandbox rejected before outbound call | P2 |
| SE-03 | Valid canonical webhook exact raw bytes passes; invalid signature/missing header/secret/raw body fails; deprecated downgrade rejected | P2 |
| SE-04 | Current nested payload/action decoding; malformed/unknown/wrong app/tenant cannot mutate canonical data | P2 |
| SE-05 | Delivery duplicate, concurrent retry, altered payload, out-of-order event, restart/crash; one coherent transition | P2 |
| SE-06 | OAuth expiry/retry and MQTT reconnect, worker ownership, backpressure; no duplicate external effects | P2 |
| SE-07 | Test scopes and offboarding guard prevent live fleet delete/package activation; secrets absent from logs | P2/P7 |
| VO-01 | DIMO existing registration unchanged; providerless manual path remains retired | P3 |
| VO-02 | HM pending/approved/rejected/revoked/expired clearance and readiness; no premature activation/billing | P3 |
| VO-03 | One `OnboardingCase`/Vehicle identity, claim lock, identical retry same result, payload conflict rejects | P3 |
| VO-04 | Competing same-VIN/source/provider/cross-org/env claims; no duplicate canonical row/active link, no tenant disclosure | P3 |
| VO-05 | Atomic activation + link/consent/outbox; failures rollback; no direct parallel billing hook | P3 |
| VO-06 | Existing disconnect/reconnect/switch/offboard distinction; provider switch preserves Vehicle.id and history, no double activation or two active links | P3 |
| VO-07 | Reject DIMO_PLUS_HM and all simultaneous combinations via API, direct service and concurrent race; preserve legacy history | P3 |
| VO-08 | Upgrade/dry-run/rollback fixtures with existing legacy records, no silent survivor selection or retroactive billing | P3 |
| VO-09 | Preserve approved readiness waiver and V2B single billing authority, flag guard; unauthorized actor rejected | P3 |
| TE-01 | Official fixture signal units, partial payload and explicit unknown/absent/zero/false handling | P4 |
| TE-02 | Duplicate, reordering, same-time conflict, stale/unknown timestamp, parallel partial updates; monotonic per-signal latest | P4 |
| TE-03 | Provider/app/env/link/tenant attribution, stale binding rejected, preactivation provider mirror does not become operational state | P4 |
| TE-04 | PG durable ingestion and projection retry/crash, no lost accepted messages | P4 |
| TE-05 | Real ClickHouse history insert/read/dedup/retry/restart and outage recovery; no distributed atomicity fiction | P4 |
| TE-06 | DIMO existing schema/queries/history/consumer behavior regression, no unauthorized backfill | P4 |
| TE-07 | Authorized retention/deletion/access across stores; event-time org history, no cross-tenant leakage | P4 |
| CO-01 | HM minimal connectivity correct pending/unknown/stale/received/revoked; no fake OBD or trip effects | P5 |
| CO-02 | Deferred intelligence consumers not invoked; DIMO existing behavior unchanged | P5 |
| UI-01 | Overview canonical fleet vs native candidates, correct counts, DIMO/HM filters, Smartcar honestly unavailable | P6 |
| UI-02 | Single Overview registration action; provider-specific steps, durable resume, errors, duplicate prevention; no other entrypoint | P6 |
| UI-03 | Unified HM single-app compatibility/clearance/transport diagnostics; no DIMO_PLUS_HM or split-app UI | P6 |
| UI-04 | Master Admin authorized/unauthorized, mobile/tablet/desktop, navigation/back/forward, i18n nine locales, accessibility | P6 |
| BI-01 | Test org and tariff setup under certified Billing authority; activation quantity exactly per policy | P7/P8 |
| BI-02 | Multiple vehicles, tiers, partial period and offboard; event-time and normal discount semantics, no retroactive backfill | P7/P8 |
| BI-03 | Provider disconnect/switch vs offboard, retry/dedup/crash recovery; no duplicate quantity | P7/P8 |
| BI-04 | Invoice/payment success/failure, renewal/period change and pricebook version under certified existing Billing; fixtures P7, Stripe TEST real P8 | P7/P8 |
| BI-05 | Stripe webhook retry and reconciliation: registry vs ledger vs Stripe; no mode mismatch/live action | P7/P8 |
| BI-06 | Actual runtime Stripe TEST, no paid charge or live provider action; 100% discount only optional test, not safety | P8 |
| OP-01 | Actual release/delta, HM cohort/env, Stripe mode, DB/schema/worker/retention inspected read-only with explicit permission | P8-B |
| OP-02 | VO ten release gates, DSRG authorization, compatible migrations, backup/recovery, unrelated release delta approved | P8-C |
| OP-03 | Free virtual HM vehicle eligibility/clearance/auth and canonical registration, actual provider receipt and history | P8-D |
| OP-04 | Actual simulator event retry/reconciliation, scoped offboard and approved cleanup; no real fleet mutation, no notification leakage | P8-D |
| OP-05 | Final scoped credentialed evidence, no unsupported OEM/live/Smartcar claim, preserved operational limits | P8-D |
| GOV-01 | Mandatory exact-HEAD CI, independent review, graph/registry validation, authority updates, no blocked gates | Every PR |
| GOV-02 | Plan SHA/hash verified, disjoint write scopes, actual merged SHA and append-only evidence, no production permission inferred | Every phase |

For Billing scenarios, actual Stripe Test Clocks/period simulation is used only if supported by the existing Billing contract and separately authorized test scope. Do not block on a fabricated ability of a simulator to provide every signal or real-world provider switch; use pinned fixtures for unsupported contract paths and retain operational limitations. Actual test count and outcomes must be recorded, not predicted.

## 7. Mandatory governance, CI and merge gates

Binding sources (read entire `AGENTS.md` independently by **every** Coordinator/Worker/Test Agent/Reviewer; full applicable authorities, not summaries):

- `AGENTS.md`, `.cursor/rules/`, `architecture/CURSOR_PROJECTS_COORDINATOR.md` (ACTIVE, #2569/#2570 governance).
- `architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md`, `architecture/MODULE_AUTHORITY_STANDARD.md`, platform master plan, `MONOREPO_AGENT_GUARDRAILS.md`, progress ledger.
- HM authority under `architecture/high-mobility/`, including P0 findings, contract pin, evidence and G10 acceptance. VO authority `architecture/vehicle-onboarding/` including target/current state, decision register, V2B evidence, authority boundaries and release gates.
- DIMO, VDC, actual telemetry/ClickHouse owning authority, Billing (`architecture/billing-saas/` and active admission), Organizations, IAM, Master Admin FEUX, i18n and compliance as routed by central registry. Use actual authoritative paths; do not create competing module authority.
- DSRG `architecture/dsrg/DEPLOYMENT_AUTHORIZATION.md`, `PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md`; all production access rules. Existing DIMO MCP/telemetry governance rules where applicable.

### 7.1 Every PR gate (non-waivable)

1. Verify admitted immutable plan commit SHA and SHA-256 of plan file; explicit allowed phase/PR, current predecessor merged, current base SHA and disjoint scopes. Document phase task contract, changed files, acceptance IDs and required gates.
2. Read actual code and prove expected behavior using real services/databases where needed; run focused units/integration/negative/upgrade/HTTP/FE/E2E suites. Applicable existing branch-protection and admitted plan CI jobs must pass. P1 maps real workflow/job identifiers, including V2B PG-03/PG-05 or successor, registry, i18n, production DB guard, applicable Billing/VLS/DIMO/ClickHouse, S4A and Master Dashboard integrated checks where required. Never assume a workflow name is exact or optional without checking live repo governance. Add missing permanent HM coverage, not skip or weaken existing gates.
3. `bash architecture/high-mobility/scripts/validate-graph.sh`, `bash architecture/scripts/validate-module-registry.sh`, applicable other authority validators, `git diff --check`, relevant build/typecheck/lint and tests. Verify actual test counts and failure of intentional negative harness tests. No skipped required suites, no production database used for test harness. Enforce disposable database guard for CI/local tests.
4. Independent technical review and architecture/governance review; independent security review for auth, identity, provider guards, privacy and migration surfaces; independent FE review for UX/authorization changes. Distinct agent execution not involved in implementation/integration. Record exact reviewed content SHA, review result PASS/HOLD/FAIL and issues/evidence. No self-review substituted. After substantive change re-review; metadata-only subsequent changes independently verify no substantive delta. Mandatory exact-HEAD CI still required on actual remote candidate HEAD. Do not manufacture PASS when only prior review HOLD exists.
5. Same-PR authority updates, evidence, decision references, graph, central registry if facts change, append ledger, platform master plan when platform ownership/roadmap decisions change, Code Changes and Architektur per G10 and subsequent meaningful changes. `ARCHITECTURE_GOVERNANCE` completion report with every affected module. Preserve historical evidence. Never promote coverage solely because code exists.
6. Refresh main and PR remote HEAD via GitHub API/CLI, confirm mergeability/base, branch protection/required approvals, latest mandatory job conclusions on exact HEAD, no substantive unreviewed changes and no unresolved blocking issue. Prior HEAD success, manual Owner assent or unrelated failures do not waive mandatory gates. No recursive commit hash inside own immutable file; separate attestation with distinct content/evidence/final SHAs. No needless attestation commits that invalidate CI; record external verification and immutable evidence references according to governance.
7. Only then merge if admitted authorization explicitly covers that PR, using approved strategy. Verify actual merge SHA on main, reconcile append-only execution ledger, refresh main and proceed when predecessor exit gates satisfied. Any unverified condition means HOLD; do not merge. No bypass or force-push protected branches.

### 7.2 Proposed autonomous merge matrix (NOT ACTIVE until admission)

| PR / phase class | Proposed future authority | Boundary |
|---|---|---|
| Candidate plan PR and plan amendments | Owner merge only | Docs-only; independent plan review and exact-HEAD checks. |
| Separate admission record PR | Explicit Owner authorization required | Verify immutable plan SHA/content hash; no automatic admission. |
| P1 contract PR(s) | Eligible for explicit autonomous authorization | No unresolved product/cost decision; docs-only. |
| P2–P6 implementation PRs | Eligible for explicit autonomous authorization | Phase prerequisites and all mandatory gates; no server or credentialed operations. |
| P7 certification PR(s) | Eligible for explicit autonomous authorization | Repository-only gates; stop at release readiness. |
| P8-A preparatory docs | Only if explicitly authorized in admission | No server access or mutation; operational gate remains closed. |
| P8-B/C/D access/release/test/migration | DENIED pending separate current-task Owner authorization | DSRG, exact SHA/scope and specific operations; no paid/live HM. |
| Scope expansion, plan body amendment, governance modification | DENIED | New Owner decision, independent review and new admitted immutable SHA. |

Coordinator should solve routine code/test/CI issues within scope without Owner interruptions, delegate disjoint tasks, escalate to stronger available models for difficult/high-risk work and record material escalation. If real independent review/subagent capability is unavailable, state limitation and HOLD; no simulated reviews. Escalate only blockers requiring Owner decision/permission, unresolvable conflicts or external dependency. Do not automatically start Smartcar or Rental redesign. At every phase exit, report actual state, remaining work and next eligible phase, not planned success.

### 7.3 Separate plan admission sequence (current next action)

A. On a new docs-only branch from refreshed main, persist this candidate plan in `architecture/high-mobility/plans/HM_MASTER_IMPLEMENTATION_PLAN.md`, record all 36 decisions in HM authority with cross-authority reconciliation and supersession; create separate evidence/acceptance/gate mapping files as needed. Verify actual path and same-PR governance. No implementation or production changes. Do not change approved meaning; propose clarifications explicitly; do not silently modify the plan or extend authorization.

B. Independent plan review covering completeness, all 28 findings, all 36 Owner decisions, single-app feasibility as conditional gate, minimal same-server safety, source claims/activation/single billing, ClickHouse reliability, UI structure, Smartcar separation, phase DAG/write scopes, existing VO decisions and realistic evidence gates. Resolve in-scope review findings, preserve history, publish docs-only plan PR with candidate content SHA and SHA-256, exact-HEAD CI, validators and final independent PASS. Do not merge before explicit Owner authorization. If mandatory provider facts still unavailable, mark exact P1 dependency instead of inventing a contract; if affects plan feasibility itself, HOLD.

C. Owner reviews and authorizes merge of plan PR. Verify merge and hash of immutable plan content (merge SHA may be distinct from reviewed plan content SHA). Separate `HM_PLAN_ADMISSION_RECORD.md` records repository, merged plan PR, admitted immutable 40-character commit pin, actual plan SHA-256, phase dependencies, scope/non-goals, applicable authorities, all decisions, exact gates, explicit per-phase merge authority and production denials. Separate Owner admission approval and verified merge of admission record required. Do not self-authorize. If substantive plan change, repeat review and Owner admission with new pin.

D. Only then launch Cursor Projects with admitted immutable plan and admission record. Coordinator reads full governance, starts P1 and proceeds automatically through eligible phases with exact-HEAD gates. Stop at P7 release readiness (or earlier HOLD). No repetitive Owner approvals for already admitted autonomous phases. P8 operational actions require separate current-task authorization.

## 8. Required evidence and final reporting

Maintain machine-readable phase progress where existing authority conventions permit, plus human evidence. No duplicate progress authority; use existing ledgers and links. Store PR number, actual remote/merge SHA, main base, approved plan pin, affected paths, acceptance IDs and results, test counts, CI URLs, review artifacts, limitations, disposition of each finding, migration status, dependency status and next action. Do not store credentials, full sensitive VIN data, private location or payment details in evidence. Preserve historical failed attempts and original HOLDs.

Suggested closeout format (fill with actual facts):

```text
OPERATION=SYNQDRIVE_HM_<PHASE>_<ACTION>
ADMITTED_PLAN_COMMIT_SHA=
ADMITTED_PLAN_CONTENT_SHA256=
PHASE=
PR_NUMBER=
FINAL_REMOTE_HEAD_SHA=
LATEST_MAIN_SHA=
MERGE_COMMIT_SHA=
PREDECESSOR_GATES=
OWNER_DECISIONS_APPLIED=
FINDINGS_DISPOSITIONS=
ACCEPTANCE_IDS_AND_RESULTS=
EXACT_HEAD_CI=
INDEPENDENT_TECHNICAL_REVIEW=
INDEPENDENT_ARCHITECTURE_REVIEW=
SECURITY_REVIEW_IF_APPLICABLE=
REVIEW_CONTENT_SHA=
POST_REVIEW_SUBSTANTIVE_DIFF=
ARCHITECTURE_GOVERNANCE=<full required report>
CROSS_WORKSTREAM_CONFLICTS=
SCHEMA_MIGRATION_STATUS=
PRODUCTION_ACCESS=NO unless separately authorized and performed
PROVIDER_MUTATIONS=NONE unless separately authorized and performed
STRIPE_RUNTIME_MODE=UNKNOWN unless actual verified runtime evidence
CREDENTIALED_SIMULATOR_CERTIFICATION=NOT_PERFORMED unless separately authorized and proven
MERGE_AUTHORIZATION=
DEPLOY_AUTHORIZATION=
MERGED=
DEPLOYED=
REGISTRY_STATUS=
REMAINING_BLOCKERS=
FINAL_VERDICT=
NEXT_ELIGIBLE_ACTION=
```

Final repository exit report must distinguish 28/28 findings accounted for from 28/28 fixed; F-004/F-011 intentionally deferred; production evidence gaps and operational tests remain pending until proven. Final operational report must differentiate repository tests, actual provider simulator results, unsupported simulator behavior and untested live OEM behavior. No general live parity or Smartcar readiness claim.

## 9. Plan review checklist and unresolved facts

The Owner has decided the product scope, not the exact implementation schema, routes, test job names, current production config or provider entitlement. The following are explicitly not inferred by this candidate plan:

- Actual one-app OEM/scope compatibility, commercial terms/free limits and MQTT namespace; P1 evidence and authorized P8 verification required.
- Actual production HM app selection, active live/dual-linked cohort, Stripe runtime mode, release/coupled migration and data retention; P8-B read-only required.
- Exact compatible ClickHouse DDL/write dedupe mechanism, existing canonical VLS signal catalogue and required schema constraints/migration ordering; P1 inspection and P4 tests required.
- Exact current Billing P3–P7, VO PR9A–C and concurrent module state at execution; refresh before phase admission and each merge. No overlapping write ownership.
- Whether a particular free simulator supports each physical/OEM signal, actual webhook type, provider switch or fault scenario. Never synthesize a credentialed pass; fixture vs operational scope clearly separated.
- P0 historical independent HOLD records remain preserved; four observed workflow successes and verified merge do not themselves create a new independent acceptance record. Reconcile this explicitly in plan PR; do not reopen entire audit unless materially required.

This plan deliberately selects a proposed phase sequence, minimum acceptance IDs, central Overview registration entrypoint (consistent with Owner's single-entrypoint instruction) and a scoped same-app test safety contract; these require final review/admission as part of the complete plan. Any material divergence from Owner-approved direction must be escalated rather than silently adopted.

**Current final state:** `CANDIDATE_NOT_ADMITTED / IMPLEMENTATION_DENIED / MERGE_DENIED / PRODUCTION_DENIED`. End of candidate contract.
