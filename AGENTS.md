# SynqDrive — Agent instructions

## Repository layout

| Path | Role |
|------|------|
| `backend/` | NestJS modular monolith, Prisma, workers, DIMO/HM integrations |
| `frontend/` | Vite + React SPA (rental, master, operator surfaces) |
| `architecture/` | Canonical module authorities, knowledge graphs, and supporting change records |
| `.cursor/rules/` | Project engineering rules (always apply) |
| `.cursor/scripts/` | Cloud Agent bootstrap + VPS deploy helpers |

## Product and platform shape (binding)

**Product:** SYNQDRIVE is a **modular, multi-tenant vehicle management and intelligence platform** (fleet, rental, telematics, vehicle health, maintenance, and operations).

**Repository:** **SYNQDRIVE-alpha** is the **active main platform repository** — one NestJS application runtime and **one shared platform database**. Historical **SYNQDRIVE-CORE** extraction is **paused/superseded**; Core remains a **reference fork** only (no automatic merge-back).

| Domain | Owns (summary) | Consumes |
|--------|----------------|----------|
| **Core** | Master Admin; IAM and entitlements; canonical vehicles and trips; Trip FSM; DS4/DBI; tire/battery/service intelligence; product-neutral platform capabilities (incl. Communication, WhatsApp, Voice, AI platform surfaces) | — |
| **Rental** | Bookings; rental customers; contracts; payments; rental-specific workflows and UI | Core via **internal contracts**, ports, NestJS DI, and guards — **not** by duplicating platform stores |
| **External product apps** (VYMOD, Fleet, etc.) | Product-specific backends when separately deployed | **Versioned Core APIs** + service-client registry when M2M gates are **explicitly armed** — defaults **fail-closed** |

**Dependency invariants:** Core **must not** depend directly on Rental **business-logic services**. Rental consumes Core through documented internal contracts. **Co-located Rental does not require M2M.** External M2M remains **disabled until separately approved** (`CORE_APP_M2M_*` defaults).

Normative detail: [`architecture/platform-reorientation/SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md`](architecture/platform-reorientation/SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md), [`architecture/platform-reorientation/MONOREPO_AGENT_GUARDRAILS.md`](architecture/platform-reorientation/MONOREPO_AGENT_GUARDRAILS.md).

**Lifecycle vocabulary (mandatory):** distinguish **IMPLEMENTED / TESTED / MERGED / DEPLOYED / PRODUCTION_VERIFIED / COMPLIANCE_REVIEWED / CERTIFIED** — never equate merge with deploy, production validation, or certification.

## Mandatory engineering compliance baseline (targets — not certification claims)

Engineering and compliance **targets** for future changes (actionable standard: [`architecture/compliance/ENGINEERING_COMPLIANCE_STANDARD.md`](architecture/compliance/ENGINEERING_COMPLIANCE_STANDARD.md)):

| Framework / law | Role in repository |
|-----------------|-------------------|
| ISO/IEC 27001:2022 | Information security management **engineering targets** |
| ISO/IEC 27701:2025 | Privacy information management **engineering targets** |
| GDPR / DSGVO | EU data protection requirements for product and platform design |
| German BDSG | Applicable national requirements where processing occurs |
| TDDDG §25 | Cookies and end-device access (consent/necessity assessment) |
| EU Data Act (Reg. (EU) 2023/2854) | Connected-vehicle / user-access data rules where applicable |

These are **not** claims of achieved ISO certification, legal approval, or regulator sign-off.

## Production deploy — operational standard (mandatory)

**Canonical runbook:** [`architecture/dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md`](architecture/dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md)

| Current Production | Value |
|--------------------|--------|
| Transport | **Direct public SSH** (`StrictHostKeyChecking=yes`, verified host key) |
| Host | `srv1374778.hstgr.cloud` |
| SSH port | `22` |
| SSH principal | **`synqdrive-admin`** |
| SSH identity | Existing authorized `~/.ssh/id_ed25519` when present; else `CLOUD_AGENT_SSH_PRIVATE_KEY` (Cursor Secret) |
| Deploy entry | **Direct SSH** (`CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1` → `cloud-agent-deploy.sh` → `vps-deploy-release.sh` on VPS) |
| CI gate | **Mandatory, non-bypassable** — latest `CI gate (all critical jobs)` **success** on `REQUESTED_DEPLOY_SHA` |

**Agents** run `cloud-agent-deploy.sh` only when the owner explicitly requested a production release in the current task. VO5C operator session and Cloud Agent bootstrap are **not** required for routine deploy.

### Agent binding rules (production)

- Set `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1` only after explicit owner deploy instruction; never set `SYNQDRIVE_VO5C_DEPLOY_AUTHORIZED=1`.
- Do not bypass or skip the production CI gate (no `CLOUD_AGENT_SKIP_CI_GATE`).
- No automatic production mutations without owner deploy instruction.
- No EXP021 / APDS / Battery / RFRF side effects unless explicitly scoped.
- SSH preflight (`cloud-agent-ssh-preflight.sh`) is connectivity/read-only prep — not a deploy substitute.

| SSH identity | Existing authorized `~/.ssh/id_ed25519` when present; else `CLOUD_AGENT_SSH_PRIVATE_KEY` (Cursor Secret). Unset secret does **not** prove SSH is impossible when a baked key exists. |
| Path B (Tailscale / `mein-vps.internal`) | Optional for some operator setups — **not** the documented routine Production deploy transport for Hostinger Path A. |

## SYNQDRIVE platform architecture and progress (mandatory)

Applies to platform, product catalog, entitlements, Master Admin, M2M, and cross-product governance in **SYNQDRIVE-alpha**.

1. **Read first:** [`architecture/platform-reorientation/SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md`](architecture/platform-reorientation/SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md) and the relevant **module authority** (central registry §2) before substantive platform/product work.
2. **Core extraction:** **PAUSED** — Alpha was copied to `SYNQDRIVE-CORE` under a separate-Core / separate-Rental / M2M intent; no automatic merge-back. **Rental remains first-class** in Alpha (in-process shared services; M2M not required co-located). Service-client slugs: `RENTAL`, `FLEET`, `VYMOD` (see Master Plan).
3. **Same-PR documentation (mandatory):** Every substantive SYNQDRIVE-alpha workstream must update **all** of the following in the **same PR** when applicable: affected **registered module authorities**, a concise **progress ledger** row in [`architecture/platform-reorientation/PROGRESS_LEDGER.md`](architecture/platform-reorientation/PROGRESS_LEDGER.md) (link to change records; do not duplicate full bodies), and the **[Platform Master Plan](architecture/platform-reorientation/SYNQDRIVE_ALPHA_PLATFORM_MASTER_PLAN.md)** when platform architecture, ownership, roadmap, or owner decisions change. Preserve superseded text with explicit `SUPERSEDED` pointers; never overwrite frozen ledger snapshots in place.
4. **Architecture-first:** Follow [`architecture/MODULE_AUTHORITY_STANDARD.md`](architecture/MODULE_AUTHORITY_STANDARD.md); do not promote to `AUTHORITY_ACTIVE` without its gates (see workflow below for registry rules).
5. **Status separation:** Keep **planned**, **implemented**, **merged**, **deployed**, and **production-validated** distinct — never equate merge with deploy or production validation.
6. **Post-merge/deploy:** Reconcile ledger lifecycle by **appending** rows or attestation blocks — verify GitHub and deploy evidence; do not edit frozen init snapshots.
7. **Completion reports:** Record architecture governance and per-module `REGISTRY_REVIEWED: UPDATED|UNCHANGED` results (see [`.cursor/rules/Architectur-Updates.mdc`](.cursor/rules/Architectur-Updates.mdc)).

## Cursor Projects Coordinator — Mandatory Execution Governance

[`architecture/CURSOR_PROJECTS_COORDINATOR.md`](architecture/CURSOR_PROJECTS_COORDINATOR.md) is **strictly additive** to this file. It does **not** replace, override, weaken, supersede, or make optional **any** existing repository instruction.

Every **Cursor Projects Coordinator** (or any agent acting as end-to-end orchestrator for a multi-phase Cursor Project workstream) **must** read [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](architecture/CURSOR_PROJECTS_COORDINATOR.md) **before starting** an admitted plan — **and** must have read **this entire `AGENTS.md` in full** before coordinating.

The Coordinator **must**:

- Require the **Coordinator**, and **every** delegated Worker, Test Agent, and Reviewer to **independently read this entire `AGENTS.md` in full** before beginning their assignment. Passing excerpts, summaries, or partial rule packs **does not** satisfy this obligation.
- Require every agent to **additionally** read and comply with **all applicable** [`.cursor/rules/`](.cursor/rules/), module authorities, FEUX/i18n/compliance obligations, and other canonical architecture authorities referenced by the admitted plan.
- On **governance conflicts** (between this file, Coordinator governance, Cursor rules, authorities, code, and admitted plans): **fail closed** on execution and merge authority until the conflict is resolved and recorded — do not silently pick a winner.
- Remain **accountable** for planning, integration, verification, documentation reconciliation, and merge execution within the admitted plan — delegation does not transfer accountability.
- Treat **autonomous merge** and **production deploy** as separate, fail-closed gates (missing plan merge authorization defaults to **denied**; deploy still requires explicit Owner instruction per DSRG).
- When Coordinator governance **V1.1** is Owner-active, additionally **must** (see [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](architecture/CURSOR_PROJECTS_COORDINATOR.md) §17–§23): maintain **workstream liveness** against live GitHub state (not cached status); **autonomously recover** mergeability conflicts and `BEHIND`/`DIRTY` PRs per admitted scope; **coordinate** concurrent workstreams by declared write scopes without mutating foreign admitted scope; **revalidate** PR HEAD, mergeability, CI, and review **immediately before merge**; **resume** admitted workstreams after recoverable blockers without silent abandonment; **refresh** governance at session/phase/recovery checkpoints; and **honestly disclose** when persistent wake/polling while idle is unsupported (§23).
- When Coordinator governance **V1.2** is **ACTIVE** on `main` (see [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](architecture/CURSOR_PROJECTS_COORDINATOR.md) **§15.3** — activation [#2691](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2691) @ `ba664ba2a16c425e5449fdf3113763b40d57ec4b`), additionally apply **§24–§29** (PR liveness cadence clarity, optional write-scope manifests, optional ledger milestone fragments **decoupled from merge admission**, standardized exact-HEAD CI attestation fields without MOI integration SHA, optional `concurrency_group` declarations, and extended §17.3 blocker classes `CI_QUEUE_STALL` / `DOCS_ONLY_FAST_PATH`). Adopt via `GOVERNANCE_REFRESH=V1.2` on running workstreams without project restart.
- When Coordinator governance **V1.3 (model policy)** is **ACTIVE** on `main` (see **§15.4** — distinct from V1.2 §24–§29), additionally apply **§6** (Composer 2.5 default, bounded Grok 4.7 escalation), **§7.2** (Grok 4.7 for AI independent reviews; distinct agent execution), and **§22.3** adoption. **Included Build subscription only**; **ZERO_ADDITIONAL_COST**. Adopt via `GOVERNANCE_REFRESH=V1.3_MODEL_POLICY` at the next §22.1 checkpoint; §7.2 applies to **new** AI reviews immediately from V1.3 merge. Autonomous merge of governance amendments is **denied** (§13.1).
- When Coordinator governance **V1.4 (review integrity)** is **ACTIVE** on `main` (see **§15.5**), additionally apply **§30** (implementer vs reviewer vs remediation identity, model provenance, immutable FAIL history, durable exact-HEAD attestations not PR-body-only, §33 operational A–M supervisor duties). Run `bash architecture/scripts/coordinator/validate-coordinator-governance.sh --regression --report` on governance changes. Adopt via `GOVERNANCE_REFRESH=V1.4_REVIEW_INTEGRITY`; §30 applies to **new** review evidence immediately from V1.4 Owner merge. `REVIEWER_AGENT_ID=N/A` is **invalid** when independent review is a merge gate.
- When Coordinator governance **V1.5 (scope companion handling)** is **ACTIVE** on `main` (see **§15.6**), additionally apply **§31** scope tiers **T0 `IN_SCOPE_PRIMARY`**, **T1 `SAFE_TECHNICAL_COMPANION` (T1.1–T1.4)**, **T2 `PROTECTED_OR_FUNCTIONAL_EXPANSION`** (pre-dispatch is **§33.A**, not T0), **§34** Supervisor P4/P5/P5.1, **§35–§36**, ops **§33**. Validator: `scope-classification.mjs` + `validate-coordinator-governance.sh --regression`. Adopt via `GOVERNANCE_REFRESH=V1.5_SCOPE_COMPANIONS`.

**All existing repository obligations remain binding.** Architecture-first workflow, module registry standards, security boundaries, branch protection, mandatory CI, and [`architecture/dsrg/DEPLOYMENT_AUTHORIZATION.md`](architecture/dsrg/DEPLOYMENT_AUTHORIZATION.md) are unchanged. Detailed orchestration contract: [`architecture/CURSOR_PROJECTS_COORDINATOR.md`](architecture/CURSOR_PROJECTS_COORDINATOR.md) (V1 + V1.1 + **ACTIVE V1.2** §24–§29 + **ACTIVE V1.3** + **ACTIVE V1.4** §30–§33 [#2910](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2910) @ `c772467220a2de1ebd4ef593a19ee8170c96d72f` + **ACTIVE V1.5** §31/§34–§36 per §15.5–§15.6).

## Mandatory architecture-first workflow

Before inspecting or changing any SynqDrive module, every agent **must** follow this workflow.

**Normative audit standard:** Every `NOT_STARTED` or `AUDIT_IN_PROGRESS` module audit must read and follow [`architecture/MODULE_AUTHORITY_STANDARD.md`](architecture/MODULE_AUTHORITY_STANDARD.md) **before** auditing or creating authority files. Detailed audit rules, mandatory file structure, Production read-only safety, and the `AUTHORITY_ACTIVE` promotion gate live in that standard — this section provides routing only.

### 1. Read the central registry first

Read [`architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md`](architecture/SYNQDRIVE_RENTAL_ARCHITECTURE.md) before substantive module work.

### 2. Find the module and check registry coverage status

Find the affected module in the registry overview table and read its **registry coverage status**. Listing alone does not mean a usable authority exists.

| Registry status | Agent action |
|-----------------|--------------|
| **`AUTHORITY_ACTIVE`** | Read all mandatory authority entry documents before substantive work (see §3). |
| **`NOT_STARTED`** | Module is inventoried only — treat as having no authority; read and execute [`MODULE_AUTHORITY_STANDARD.md`](architecture/MODULE_AUTHORITY_STANDARD.md) before substantive work (see §4). |
| **`AUDIT_IN_PROGRESS`** | Read existing partial audit artifacts; continue under [`MODULE_AUTHORITY_STANDARD.md`](architecture/MODULE_AUTHORITY_STANDARD.md); do not treat partial docs as complete authority (see §5). |
| **`SUPERSEDED`** | Do not extend the superseded authority; follow the successor pointer (see §6). |

Registry coverage status is separate from each authority’s native lifecycle, maturity, epistemic, and validation statuses.

### 3. If registry status is `AUTHORITY_ACTIVE`

- Read all mandatory authority entry documents listed in the registry.
- Inspect scope boundaries, current state, invariants, decisions, evidence, contradictions, open questions, and validation commands.
- Update the authority in the **same workstream/PR** when the change is substantive.

### 4. If registry status is `NOT_STARTED`

The module is only inventoried and must be treated like a module with **no authority**. A listed `NOT_STARTED` module must **never** be treated as already understood, documented, audited, or safe to change based only on its registry entry.

Before substantive implementation:

1. Read and follow [`architecture/MODULE_AUTHORITY_STANDARD.md`](architecture/MODULE_AUTHORITY_STANDARD.md) completely.
2. Set registry status to `AUDIT_IN_PROGRESS` when reconstruction begins.
3. Perform the **repository current-state audit** and, for runtime-bearing modules, a **read-only Production-VPS audit** per the standard.
4. Treat `origin/main` and deployed Production as **separate baselines**; record and reconcile drift.
5. If Production access is unavailable, record the non-secret blocker in `AUDIT_MANIFEST.md` / `evidence/PRODUCTION_BASELINE.md` — do **not** invent runtime facts.
6. Do **not** promote a deployed runtime-bearing module to `AUTHORITY_ACTIVE` without the required Production audit (`VERIFIED_READ_ONLY`, or justified `PRODUCTION_NOT_APPLICABLE` / `NOT_DEPLOYED`).
7. Production audits are **read-only by default**. Never deploy, restart processes, modify flags, mutate data, reprocess events, enqueue jobs, run migrations, or modify Production during an audit without **separate, explicit user authorization**.
8. Create authority artifacts per the standard’s mandatory directory structure; use [`architecture/tankstellenerkennung/`](architecture/tankstellenerkennung/) as the structural reference.
9. Classify knowledge on **three separate axes** (never merge into one field):
   - **Registry coverage status** — `NOT_STARTED`, `AUDIT_IN_PROGRESS`, `AUTHORITY_ACTIVE`, `SUPERSEDED`
   - **Epistemic state** — for example `CONFIRMED`, `INFERRED`, `HISTORICAL`, `UNKNOWN`, `CONTRADICTED`
   - **Decision / validation status** — for example `PROPOSED`, `EXPERIMENTAL`, `VALIDATED`, `PRODUCTION_VALIDATED`, `REJECTED`, `SUPERSEDED`
   Follow the owning module authority’s exact schema where it defines equivalent vocabulary.
10. Promote to `AUTHORITY_ACTIVE` only when the standard’s promotion gate is satisfied.
11. Update the module’s registry row and detailed authority section in the **same workstream/PR**.

Agents have repository access and are expected to have configured Production-VPS access. Verify with `bash .cursor/scripts/cloud-agent-verify-vps.sh` before Production inspection.

### 5. If registry status is `AUDIT_IN_PROGRESS`

- Read and continue under [`architecture/MODULE_AUTHORITY_STANDARD.md`](architecture/MODULE_AUTHORITY_STANDARD.md).
- Read all existing partial audit artifacts.
- Do **not** treat them as complete authority.
- Complete missing repository and Production audit surfaces required for the task.
- Explicitly preserve unresolved gaps and uncertainty.
- Do **not** silently set `AUTHORITY_ACTIVE` merely because files exist.

### 6. If registry status is `SUPERSEDED`

- Do **not** extend the superseded authority.
- Follow the successor pointer in the registry.
- Preserve the superseded entry for historical navigation.

### 7. If the module is entirely absent from the inventory

- Add an inventory row with initial registry status `NOT_STARTED` (module name, mini description, registry status).
- Then read and execute [`architecture/MODULE_AUTHORITY_STANDARD.md`](architecture/MODULE_AUTHORITY_STANDARD.md) when substantive work is requested.

### 8. Supporting documents are evidence, not default authority

Root-level architecture phase/change documents (for example `architecture/P1_*`, `architecture/BATTERY_V2_*`, `architecture/FUEL_STATION_*`) are **supporting evidence** unless a registered authority explicitly designates them as current authority. Do not infer that a module is documented merely because flat `architecture/*.md` files mention it.

### 9. During and after work

- **Code and verified runtime evidence** remain the source of truth for current behavior.
- The **registered authority** is the canonical architectural memory and navigation layer.
- Conflicts between code and documentation must be **recorded and resolved** — never silently overwritten.
- Cross-module changes require consultation and updates of **every owning authority**.
- Substantive behavior/architecture/signal/lifecycle/calculation/queue/worker/integration/persistence/API/UI-contract changes must update the affected authority in the **same workstream/PR**.
- Preserve **BEFORE**, **WHY**, **CHANGE**, alternatives, expected effect, validation, observed effect, non-effects, tradeoffs, remaining gaps, and evidence where applicable.
- Run applicable authority validators.
- The final report must state which architecture authorities and change records were updated.

#### Registry synchronization gate

After substantive work, before declaring the task complete:

1. Determine every **affected module** from the final diff.
2. Update every affected **module authority** in the same PR when the change is substantive.
3. Re-read each affected registry **overview row** after the authority update.
4. For `AUTHORITY_ACTIVE` modules, also re-read the **mandatory detailed authority section**. For `AUDIT_IN_PROGRESS`, review partial detail/authority material when present. `NOT_STARTED` has no active detailed section. `SUPERSEDED` follows its historical section and successor pointer.
5. Update the central registry **only if** any listed metadata changed (module name, mini description, registry coverage status, authority-native status, authority path, scope, boundaries, mandatory entry documents, validation commands, successor, Last updated).
6. Explicitly report `REGISTRY_REVIEWED: UPDATED` or `REGISTRY_REVIEWED: UNCHANGED` for **every** affected module, with before/after registry coverage status and reason.
7. Run the central registry validator: `bash architecture/scripts/validate-module-registry.sh`
8. A missing registry review result is **incomplete work**.

**Important:**

- An ordinary change to an `AUTHORITY_ACTIVE` module normally leaves it `AUTHORITY_ACTIVE`.
- Registry coverage status expresses documentation/authority coverage, **not** feature maturity.
- Authority-native, epistemic, and decision/validation statuses remain **separate axes**.
- Never promote or downgrade a module merely because files or implementation changes exist.
- Cross-module changes require **one review result per affected module**.

See [`.cursor/rules/Architectur-Updates.mdc`](.cursor/rules/Architectur-Updates.mdc) for the mandatory `ARCHITECTURE_GOVERNANCE` completion report contract.

## Local development (reference)

```bash
cd backend && npm ci && npx prisma generate
cd ../frontend && npm ci
cd backend && npm run infra:up          # postgres, redis, clickhouse via docker compose (local dev only)
cd backend && npm run start:dev
cd frontend && npm run dev
```

Env template: `backend/.env.example` — **never commit real secrets**.

ClickHouse: backend connects via `CLICKHOUSE_URL` only (optional). Local dev may use `npm run infra:up` for Docker Compose; production may use native/external/self-hosted — see `architecture/CLICKHOUSE_RUNTIME_AND_BOUNDARIES_2026-07-08.md`. Verify: `npm run clickhouse:ping:url`. **Do not** run `infra:up` blindly on a prod VPS.

---

## Cursor Cloud Agent setup

Cloud Agents use `.cursor/environment.json` (Dockerfile + install/start scripts).
**Configure credentials in the [Cursor Cloud Agents dashboard](https://cursor.com/dashboard/cloud-agents) → Secrets tab — never in git.**

### Runtime Secret vs Environment Variable

Both types are injected as shell environment variables at agent runtime. The difference is visibility to the AI agent:

| Cursor type | Use for | Agent can read value? | Redacted in chat/commits? |
|-------------|---------|----------------------|---------------------------|
| **Runtime Secret** | Passwords, private keys, API secrets, DB URLs | No (`[REDACTED]`) | Yes |
| **Environment Variable** | Hostnames, usernames, public URLs, feature flags | Yes | No |

**Rule of thumb for SynqDrive:**

- **Runtime Secret:** anything that must not appear in commits or agent transcripts.
- **Environment Variable:** non-sensitive config the agent may need to see (e.g. `CLOUD_AGENT_VPS_HOST`).

Build-time-only credentials (private npm registries) → **Build Secret** (not used for VPS deploy).

### Choose a VPS path

| Path | When | `CLOUD_AGENT_VPS_HOST` | `TAILSCALE_AUTH_KEY` |
|------|------|--------------------------|----------------------|
| **A — Public SSH** (simpler) | Deploy only, Hostinger SSH reachable | `srv1374778.hstgr.cloud` | **Do not add** |
| **B — Tailscale** (more secure) | Private VPS + optional prod DB from agent | `mein-vps.internal` | **Runtime Secret** |

**Tailscale without using it:** do **not** create an empty `TAILSCALE_AUTH_KEY` entry. Omit the variable entirely — `cloud-agent-start.sh` only connects when the key is set and non-empty. Add it later when you switch to path B.

### Dashboard checklist (one-time)

1. **Connect SCM** — GitHub/GitLab with read-write on this repo.
2. **Create environment** — select this repo; Cursor builds from `.cursor/environment.json`.
3. **Network policy** — Dashboard → Cloud Agents → **Security**:
   - Mode: **Default + allowlist** (recommended)
   - Path A: `srv1374778.hstgr.cloud`, `app.synqdrive.eu`, `github.com`
   - Path B: also `mein-vps.internal`
   - Required artifact host: `cloud-agent-artifacts.s3.us-east-1.amazonaws.com`
4. **Tailscale ACL** (path B only) — allow node `synqdrive-cursor-cloud` → `mein-vps` on TCP **22** and **5432**.
5. **Secrets** — see table below.
6. **Restart** the Cloud Agent after adding or changing secrets.

#### Secrets inventory

| Name | Cursor type | Path A (public SSH) | Path B (Tailscale) |
|------|-------------|---------------------|---------------------|
| `CLOUD_AGENT_SSH_PRIVATE_KEY` | **Runtime Secret** | Optional when the environment image already has `~/.ssh/id_ed25519`; required on fresh agents without a baked key | Required |
| `CLOUD_AGENT_VPS_HOST` | Environment Variable | `srv1374778.hstgr.cloud` | `mein-vps.internal` |
| `CLOUD_AGENT_SSH_USER` | Environment Variable | Omit or `synqdrive-admin` (Hostinger disables root SSH) | `root` (optional) |
| `CLOUD_AGENT_SSH_KNOWN_HOSTS_FILE` | Environment Variable | Optional path to operator-verified `known_hosts` for production (required before first Hostinger SSH if `~/.ssh/known_hosts` has no entry) | Optional |
| `TAILSCALE_AUTH_KEY` | **Runtime Secret** | **omit** | Required |
| `DATABASE_URL` | **Runtime Secret** | omit (unless needed) | Optional (prod DB via tailnet) |
| `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY` | Runtime Secret | As needed for task | As needed |
| `DIMO_API_KEY`, `DIMO_PRIVATE_KEY`, `DIMO_CLIENT_ID` | Runtime Secret | As needed | As needed |
| `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET` | Runtime Secret | As needed for email deploy | As needed |
| `HOSTINGER_API_TOKEN` | Runtime Secret | For `sync-resend-dns-to-hostinger.sh` (DNS) | Optional |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Runtime Secret | As needed | As needed |
| `TWILIO_ACCOUNT_SID`, `TWILIO_API_KEY_SID`, `TWILIO_API_KEY_SECRET`, `TWILIO_AUTH_TOKEN` | Runtime Secret | Voice Assistant PSTN | As needed |
| `TWILIO_VOICE_WEBHOOK_BASE_URL` | Environment Variable | `https://app.synqdrive.eu` (prod webhook base) | As needed |
| Other keys from `backend/.env.example` | Runtime Secret | As needed | As needed |

#### MCP servers (Cursor agent tooling)

Project template: `.cursor/mcp.json.example` (committed). Runtime config: `.cursor/mcp.json` (gitignored, generated at Cloud Agent install).

| Server | Auth | Required secrets / setup |
|--------|------|--------------------------|
| **didit** | OAuth (browser on first tool call) | No API key — log in via Cursor MCP UI |
| **dimo** | Env | `DIMO_CLIENT_ID`, `DIMO_PRIVATE_KEY`, `DIMO_DOMAIN` (e.g. `https://app.synqdrive.eu/auth/dimo/callback`) |
| **resend** | Env | `RESEND_API_KEY` (Bearer to `https://mcp.resend.com/mcp`) |
| **stripe** | Env | `STRIPE_SECRET_KEY` (Bearer to `https://mcp.stripe.com`) |
| **hostinger-api** | Env | `HOSTINGER_API_TOKEN` |

Cloud Agent bootstrap runs `cloud-agent-mcp-setup.sh` during install (writes `.cursor/mcp.json`). After adding secrets, restart the Cloud Agent. Didit still needs one-time OAuth in the MCP panel.

Local Cursor: copy the example or run `bash .cursor/scripts/cloud-agent-mcp-setup.sh`, then reload the window.

`CLOUD_AGENT_SSH_PRIVATE_KEY` = full PEM from local `id_ed25519` (Windows: `C:\Users\<you>\.ssh\id_ed25519`).

### VPS connectivity

On boot, `cloud-agent-start.sh`:

1. Connects Tailscale **only if** `TAILSCALE_AUTH_KEY` is set (path B).
2. Materializes `~/.ssh/id_ed25519` from `CLOUD_AGENT_SSH_PRIVATE_KEY`.
3. Runs connectivity checks when Tailscale is active (path B).

Manual verification inside a Cloud Agent shell:

```bash
bash .cursor/scripts/cloud-agent-ssh-preflight.sh
bash .cursor/scripts/cloud-agent-verify-vps.sh
ssh synqdrive-admin@${CLOUD_AGENT_VPS_HOST:-srv1374778.hstgr.cloud} 'hostname'
```

Path B only — HTTP(S) via Tailscale proxy:

```bash
source ~/.cursor-cloud-proxy.env
```

### SSH without Tailscale (path A — recommended for Production VPS access)

No Tailscale account or auth key required for Hostinger public SSH. Production **release** still uses the VO5C **operator** pinned runner on the VPS (not `cloud-agent-deploy.sh` while bootstrap is inactive).

**Minimum secrets (Cursor dashboard):**

| Name | Type | Value |
|------|------|-------|
| `CLOUD_AGENT_SSH_PRIVATE_KEY` | Runtime Secret | Your `id_ed25519` private key (full PEM) — omit only if the agent image already ships the authorized key |
| `CLOUD_AGENT_VPS_HOST` | Environment Variable | `srv1374778.hstgr.cloud` |
| `CLOUD_AGENT_SSH_USER` | Environment Variable | `synqdrive-admin` (or omit; scripts map Hostinger hosts automatically) |

**Do not add** `TAILSCALE_AUTH_KEY`.

**Allowlist:** `srv1374778.hstgr.cloud`, `app.synqdrive.eu`, `github.com`.

**Prerequisite:** VPS SSH (port 22) must be reachable from Cursor Cloud Agent IPs. Hostinger firewall must allow inbound SSH (key-only auth). If SSH is IP-restricted to your home IP only, path A will fail — use path B (Tailscale) instead.

**SSH connectivity check (Cloud Agent — not a deploy):**

```bash
bash .cursor/scripts/cloud-agent-ssh-preflight.sh
```

---

## Production deploy (single VPS, direct SSH)

**Full procedure:** [architecture/dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md](architecture/dsrg/PRODUCTION_VPS_ACCESS_AND_DEPLOY_RUNBOOK.md) and [architecture/dsrg/DEPLOYMENT_AUTHORIZATION.md](architecture/dsrg/DEPLOYMENT_AUTHORIZATION.md). Skill: [`.cursor/skills/vps-deploy/SKILL.md`](.cursor/skills/vps-deploy/SKILL.md).

SynqDrive production runs on **one Hostinger VPS** — there is no separate staging VM. Routine releases: **owner instructs deploy in Cursor** → agent runs `cloud-agent-deploy.sh` → SSH as `synqdrive-admin` → **`/opt/synqdrive/current/backend/scripts/ops/vps-deploy-release.sh`** with exact `SYNQDRIVE_REQUESTED_DEPLOY_SHA` → DB backup, migrate, rolling replicas A/B (3001/3002), P4B16 attestation, public health check.

**Owner authorization (canonical):** set `CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1` only when the owner explicitly requested a production release in the current task. Agents must **not** set `SYNQDRIVE_VO5C_DEPLOY_AUTHORIZED=1`.

**VO5C pinned runner + operator session + Cloud Agent bootstrap** remain **optional** break-glass paths when `VO5C_PRODUCTION_DEPLOY_ENFORCEMENT_ACTIVE=1` is armed on the VPS — not required for routine deploy.

Always **push `main` to GitHub** before deploy when using default git preflight; the requested SHA must match the pushed commit (or use explicit SHA env).

**Documented production evidence (repository):** operator pin promotion + `vps-vo5c-first-security-deploy-preflight.sh` **PREFLIGHT_PASS** on Production ([`architecture/dsrg/evidence/DSRG_02_PIN_REPROMOTION_2026-10-11.md`](architecture/dsrg/evidence/DSRG_02_PIN_REPROMOTION_2026-10-11.md)); dual-replica scheduler roles recorded there (`3001` LEADER / `3002` FOLLOWER). **Not claimed in docs:** end-to-end application promotion via the pinned runner on Production without a separate owner attestation record ([`architecture/dsrg/evidence/GATE_A_READINESS.md`](architecture/dsrg/evidence/GATE_A_READINESS.md)).

1. `git status` / `git diff` — review changes; never commit secrets.
2. Commit and `git push origin main` when needed.
3. When the owner asked to deploy production:

```bash
CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1 bash .cursor/scripts/cloud-agent-deploy.sh
```

The script: SSH identity + trusted host key → git preflight → **mandatory CI gate (all critical jobs; not bypassable)** → SSH → `vps-deploy-release.sh` on VPS → public health check.

Exit codes: `0` success; `2` release OK but public health failed; `3` P4B16 partial success; `4` monitoring outcome failure; `41` missing owner deploy ack; `46` VPS deploy script missing.

### Deploy-only / explicit SHA

```bash
CLOUD_AGENT_OWNER_DEPLOY_AUTHORIZED=1 \
CLOUD_AGENT_SKIP_GIT_PREFLIGHT=1 \
CLOUD_AGENT_REQUESTED_DEPLOY_SHA=<40-char-sha> \
bash .cursor/scripts/cloud-agent-deploy.sh
```

### Overrides (optional)

| Name | Type | Default |
|------|------|---------|
| `CLOUD_AGENT_VPS_HOST` | Environment Variable | `srv1374778.hstgr.cloud` |
| `CLOUD_AGENT_HEALTH_URL` | Environment Variable | `https://app.synqdrive.eu/api/v1/health` |
| `CLOUD_AGENT_VPS_DEPLOY_SCRIPT` | Environment Variable | `/opt/synqdrive/current/backend/scripts/ops/vps-deploy-release.sh` |

---

## Tests

```bash
cd backend && npm test
cd frontend && npm test
```

## Architecture rules

- Preserve multi-tenant org scoping — no hardcoded org/vehicle IDs.
- DIMO Segments are canonical trip boundaries; use DIMO MCP for DIMO work.
- AI Upload: never auto-apply unconfirmed extraction results.

## Frontend UI/UX authority (mandatory for agents)

Before **any** frontend change (bugs, layout, dialogs, tables, navigation, shared components, responsive work):

1. Read [`architecture/frontend-ui-ux/governance/CANONICAL_AUTHORITY_MAP.md`](architecture/frontend-ui-ux/governance/CANONICAL_AUTHORITY_MAP.md).
2. Read [`architecture/frontend-ui-ux/AGENT_CONTRACT.md`](architecture/frontend-ui-ux/AGENT_CONTRACT.md) and [`design-system/SHARED_DESIGN_SYSTEM.md`](architecture/frontend-ui-ux/design-system/SHARED_DESIGN_SYSTEM.md).
3. Read [`governance/CROSS_PRODUCT_CHANGE_POLICY.md`](architecture/frontend-ui-ux/governance/CROSS_PRODUCT_CHANGE_POLICY.md) and [`governance/FIGMA_AND_VISUAL_PRECEDENCE.md`](architecture/frontend-ui-ux/governance/FIGMA_AND_VISUAL_PRECEDENCE.md).
4. Read each affected product authority (`products/master-admin|rental|operator`) — `AGENT_CONTRACT.md`, `CURRENT_STATE.md`, screen inventory.
5. For user-visible copy: follow [`architecture/internationalization/`](architecture/internationalization/) (9 locales).

**Default visual contract:** registered FEUX architecture + implemented tokens — **not** unconditional Figma SSOT, **not** `docs/ui/*` (superseded — see [`docs/ui/README.md`](docs/ui/README.md)).

Approved redesigns: [`governance/FUTURE_DESIGN_CHANGE_POLICY.md`](architecture/frontend-ui-ux/governance/FUTURE_DESIGN_CHANGE_POLICY.md).

Validation: `bash architecture/frontend-ui-ux/scripts/validate-graph.sh` (+ product graphs) and `bash architecture/scripts/validate-module-registry.sh`.

## Internationalization (i18n)

SynqDrive officially supports **9 product locales**: `de`, `en`, `pl`, `fr`, `cs`, `nl`, `es`, `tr`, `it`.

- Canonical platform locale registry: `frontend/src/i18n/locales.ts`
- Canonical platform runtime and dictionaries: `frontend/src/i18n/*`
- Mandatory engineering rule: `.cursor/rules/i18n.mdc`
- `frontend/src/rental/i18n/*` remains a transitional compatibility/runtime island until Integration 2 provider consolidation; do not add competing i18n frameworks.
- New or changed user-facing copy must be localization-aware across all 9 supported locales; no locale may silently disappear.
- Do not claim completeness via English dictionary spread/inheritance (`...en`).
- Structural guardrails: `cd frontend && npm run i18n:check` (active after Integration 1B.1 merges)
- Governance audit: `docs/audits/i18n-integration-1b1-governance-authority-2026-09-08.md`
- **3,091** legacy hardcoded-copy inventory records and **4,067** enhanced governance findings are distinct datasets; do not conflate them.
- Runtime provider activation is Integration 2 — not part of 1B.1.
