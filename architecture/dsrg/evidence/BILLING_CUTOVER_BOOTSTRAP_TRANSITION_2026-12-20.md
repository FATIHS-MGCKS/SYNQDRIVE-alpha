# Billing pricebook cutover — hash-verified ops bootstrap and transition path (DSRG)

| Field | Value |
|-------|-------|
| Date | 2026-12-20 |
| Operation | `SYNQDRIVE_DEPLOYMENT_BOOTSTRAP_TRANSITION_CLOSURE` (PR [#2854](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2854), branch `cursor/billing-cutover-prep-19e7`) |
| Baseline production SHA | `1f8e09136a367354eb57c309d3b20152e50e30f5` |
| Lifecycle | **IMPLEMENTED / TESTED (disposable CI-class rehearsal)** — not MERGED, not INSTALLED, not DEPLOYED, not PRODUCTION_VERIFIED |
| Production mutations by this change | **None.** Read-only VPS inspection only (nginx layout, PM2 ownership, sudo capability, deploy entrypoint). No nginx install, no `pm2 stop`, no migrate, no deploy. |
| Owner gates unchanged | OD-RELEASE-AUTH, OD-P3-CUTOVER, explicit DSRG deploy instruction, **separate Owner authorization to install the bootstrap** |

## 1. Problem (BEFORE)

1. Cutover ops scripts (barrier, executor, interlock shim) lived only under `/opt/synqdrive/current`, i.e. in the **old** production release, so they could not be trusted or even present before the release switch.
2. The nginx barrier snippet mixed `map` (http context) with `location` (server context) and referenced a proxy snippet that does not exist on the Hostinger host. It could not pass `nginx -t` on the live layout.
3. PM2 replicas (`synqdrive`, `synqdrive-b`) run under the **root** PM2 daemon (`/root/.pm2`); the operator PM2 home (`/home/synqdrive-admin/.pm2`) is empty. A `pm2 jlist` as `synqdrive-admin` therefore reports "nothing running" — a false PASS for the shutdown guard.
4. The **old** on-production `vps-deploy-release.sh` (`1f8e091`) never calls the new interlock; it would happily run the P2–P5 billing migrations through the ordinary rolling path.
5. The executor assumed pre-stopped replicas and had no enforceable phase order.

## 2. Design (CHANGE)

### 2.1 Fixed-path, hash-verified bootstrap (independent of `/opt/synqdrive/current`)

```
/opt/synqdrive/shared/billing-pricebook-cutover-bootstrap/      (root:root, 0755, never inside a release dir)
  PIN.env                      0600  BOOTSTRAP_SHA, ENTRY_SHA256, CRITICAL_MANIFEST_SHA256, TREE_MANIFEST_SHA256, TREE path
  bin/billing-cutover-entry.sh 0750  self-contained verifier + exec trampoline (no sourcing of unverified code)
  trees/<40-hex SHA>/          exact-SHA git checkout, root-owned, group/other not writable
```

| Component | Path | Role |
|-----------|------|------|
| Installer | `backend/scripts/ops/billing-pricebook-cutover-bootstrap-install.sh` | `install --sha --staged-dir --expect-critical-manifest-sha256` / `verify` / `uninstall`. Verifies the staged tree against an **Owner-authorized** critical-manifest SHA-256 before anything is installed; atomic PIN write; post-install self-check; rolls back on failure. |
| Entry | `backend/scripts/ops/billing-pricebook-cutover-entry.sh` | Unsets `BASH_ENV`/`LD_PRELOAD` and every test/override variable; verifies PIN ownership/mode, entry hash, tree `HEAD == BOOTSTRAP_SHA`, clean ops tree, tree-manifest hash (all tracked files under `backend/scripts/ops`), critical-manifest hash and every critical file hash, entry == tree copy. Any failure exits **45** and never `exec`s the executor. |
| Critical manifest | `backend/scripts/ops/billing-pricebook-cutover-bootstrap.manifest.sha256` | One SHA-256 per script/template the cutover trusts (installer, entry, executor, cutover lib, nginx barrier lib + scripts + templates, path/migration/mutator manifests, candidate-hook files `vps-deploy-release.sh`, admission lib, replica libs/topology, DB deploy preflight). |
| Generator / drift gate | `backend/scripts/ops/billing-pricebook-cutover-bootstrap-write-manifest.sh [--check]` | Regenerates the manifest; `--check` runs in the contract selftest (CI fails on drift). |

Trust anchor: the **Owner-authorized critical-manifest SHA-256** (reviewed in the PR) plus the exact bootstrap commit SHA. The bootstrap needs no network access, no `/opt/synqdrive/current`, and no mutable git remote at run time.

### 2.2 Nginx barrier for the real Hostinger layout

Live layout (read-only audit): nginx 1.24.0; `nginx.conf` includes `conf.d/*.conf` and `sites-enabled/*` at http level; one regular-file site `sites-enabled/synqdrive` with an `upstream` block, a 443 TLS proxy `server{}` and a 301 redirect `server{}` on port 80; no proxy snippets.

- **http context**: `conf.d/00-synqdrive-billing-cutover-barrier-map.conf` (template `billing-pricebook-cutover-nginx-barrier.http.conf.tmpl`) — three `map`s: method mutates, covered path (case-insensitive `~*`, mirrors `billing-pricebook-cutover-mutation-http-paths.manifest`), combined block flag.
- **server context**: a managed `# BEGIN/END SYNQDRIVE_BILLING_CUTOVER_BARRIER` `include` inserted into every `server{}` that contains `proxy_pass` (template `…server.conf.tmpl`): `if ($flag) { return 503; }` + `error_page 503 @named_location` returning JSON `{"code":"PRICEBOOK_MUTATIONS_DRAINING",…}` with `Retry-After` and `Cache-Control: no-store`. The 80→443 redirect server is untouched.
- **enable**: backup + sha256 capture → render → install → `nginx -t` → reload; any failure restores the byte-identical site. **verify on**: waits for consecutive 503s (graceful-reload race), then PUT/POST/PATCH/DELETE → 503 + JSON + `Retry-After`, upper-case path → 503, subscription path → 503, `GET /api/v1/health` → 200, covered GET/OPTIONS not 503, uncovered mutation not 503. **disable**: strips the managed block, `nginx -t`, reload, **sha256 equals the pre-enable capture** (exit 5 on drift); **verify off** waits for consecutive non-503.
- The verifier's own probe uses a fixed zero-UUID path with no credentials, so on production it reaches the application's auth guard at worst.

### 2.3 PM2 execution principal

The executor requires **uid 0 with `SUDO_USER=synqdrive-admin`** (i.e. `sudo -n -H <entry> …`, the same principal pattern as `cloud-agent-deploy.sh` → `vps-deploy-release.sh`). PM2 is always addressed with explicit `PM2_HOME=/root/.pm2`; the `/home/synqdrive-admin/.pm2` home is additionally checked for running replicas. Fail-closed rules: daemon not running (no `pm2.pid`) → **HOLD 47** (never spawn a daemon); replicas absent from the queried home → **HOLD 47** (wrong-principal detector, replaces the former silent PASS); any replica running under either home, or API ports 3001/3002 listening → **FAIL 1**. `pm2 stop` is used without `pm2 save` mid-window so a stopped dump is never persisted. **No new privilege is required** — `synqdrive-admin` already has `NOPASSWD: ALL` on the host (see audit); a narrowed sudoers drop-in is an optional Owner decision documented in the installation authorization request.

### 2.4 Legacy rolling-path interlock (reachable before the first new-code deploy)

The old executor (`1f8e091`) sources `lib/vps-vo5c-deploy-admission.lib.sh` **from the candidate release tree** and calls `vps_vo5c_assert_deploy_target_admitted` after clone and before `npm ci`/migrate (order asserted by a contract test against a committed copy of that script, `fixtures/vps-deploy-release.production-1f8e091.sh.txt`). The admission lib now ends with a hook that, when the candidate carries `billing-pricebook-cutover.lib.sh`, runs `billing_pricebook_cutover_assert_canonical_rolling_deploy_allowed`. Decision by **database truth** (`_prisma_migrations` via `psql`, filtered to P2–P5 migrations present in the candidate), not `prisma migrate status` exit codes:

| Situation | Result |
|-----------|--------|
| Nothing pending, first-cutover flag off | allowed |
| Pending (or DB unknown, or flag armed) and no valid window | **exit 43 `ROLLING_FORBIDDEN`** (candidate deploy aborts before any migration) |
| Pending + valid window token + `NO_ROLLING=1` + caller is a descendant of the registered executor PID | allowed (the executor's own migrate phase) |

The window token requires: matching `CUTOVER_SHA`, non-expired window, all phases through `CONTAINED`, barrier marker present, drain flag true in `backend.env`, replicas verified stopped. Setting the env flag by hand is not sufficient. The same assertion is also unconditional in the new `vps-deploy-release.sh`.

### 2.5 Executor phases (enforced, SHA-bound)

`begin → barrier-on → drain-flag → drain-wait → contain → migrate → promote → (operator smoke) → finish`; `full` chains the first seven. Each phase re-checks recorded prerequisite phases for the same SHA from the root-owned state file; `migrate` writes `MIGRATE_STARTED` before the candidate deploy runs, after which `abort`, a re-run of `migrate`, or any "restart old code" path is **HOLD 47**. `promote` switches `current`, restarts replica A then B under root PM2, verifies, and requires the P4B16 attestation hook (refuses an unattested promotion). `finish --smoke-ack YES` restores the env flags (PRESENT keys to prior value, ABSENT keys removed), reloads replicas, removes the barrier byte-exactly and verifies off. `full` does **not** assume pre-stopped replicas: containment is an explicit phase.

## 3. Validation (repository, disposable)

| Check | Command | Observed |
|-------|---------|----------|
| Contract selftest (static contracts, manifests, PM2 principal, interlock + legacy-admission hook, phase ordering, env helpers, bootstrap install/tamper/uninstall) | `bash backend/scripts/ops/billing-pricebook-cutover-executor.contract.selftest.sh` | PASS (root and unprivileged `nobody`) |
| Real-nginx barrier rehearsal on the production-derived site | `BILLING_CUTOVER_REQUIRE_NGINX=1 bash backend/scripts/test/billing-pricebook-cutover-nginx-barrier-rehearsal.sh` | PASS nginx 1.24.0 (same version as production) |
| Executor rehearsal (full / finish / pre-migrate abort / failed-migrate HOLD) | `BILLING_CUTOVER_REQUIRE_NGINX=1 bash backend/scripts/test/billing-pricebook-cutover-executor-rehearsal.sh` | PASS nginx 1.24.0 |
| Jest contract | `cd backend && npx jest src/modules/billing/pricebook-cutover-503.contract.spec.ts` | PASS 18/18 |
| Bundle manifest | `backend/scripts/ops/update-production-database-guard-bundle-manifest.sh` regenerated | see PR CI |

CI wiring: steps 8d-1/8d-2/8d-3 of `production-database-guard-postgres-gate.sh` (the gate script installs `nginx-light` on GitHub runners and sets `BILLING_CUTOVER_REQUIRE_NGINX=1`; workflow YAML is intentionally untouched — governance-authority path); `pricebook-publish-postgres-ci.sh` already runs the selftest. The PROGRESS_LEDGER is rendered from the MOI fragment on main (fragments-only PR policy).

### Rehearsal scope — honest limits

Real: executor, cutover lib, nginx barrier lib/scripts, interlock, bootstrap installer/entry, real `nginx`, real `ss` port checks. **Stubbed**: PM2 daemon (fake `pm2` over stub HTTP processes), the candidate `vps-deploy-release.sh` internals (backup/migrate/build), the release replica libs and the P4B16 publisher. Therefore PM2 restart semantics, a real Prisma migrate on the production schema, real replica health/SHA verification and attestation remain **unverified until the VPS rehearsal** below.

## 4. VPS rehearsal checklist (NOT executed — requires explicit Owner authorization)

1. Install the bootstrap (see the installation authorization request); run `entry --self-check` → `BILLING_CUTOVER_BOOTSTRAP=VERIFIED`.
2. `sudo -n -H <entry> status` and `preflight --sha <candidate>` — read-only.
3. Verify the barrier include model on the **live** site without reload: render-only check (`preflight` runs `barrier_render_site_with_include` on the live site).
4. In a low-traffic window, with Owner approval: `barrier-on`, `verify on`, then `disable` + `verify off` (no deploy) to prove reversibility on the real host; confirm `diff` of `sites-enabled/synqdrive` against the pre-capture is empty.
5. Confirm root-PM2 visibility: `sudo -n -H env PM2_HOME=/root/.pm2 pm2 jlist` lists `synqdrive` and `synqdrive-b`.
6. Dry-run the interlock: with the candidate tree staged, invoke the legacy path up to admission only and confirm exit **43** before any build/migrate.
7. Only then proceed to Stage B.

## 5. Risks and recorded gaps

- **Reboot mid-window**: root PM2 resurrects replicas from its dump (the old code, still `online` in the dump because `pm2 save` is never run while stopped). nginx barrier files persist across reboot, so mutations stay 503; the drain flag stays in `backend.env`. Procedure: treat as **HOLD**, re-run `status`, re-run `contain`; never run `migrate` while the barrier/state are inconsistent.
- **Graceful reload race**: barrier on/off is deterministic only after old workers drain; verification therefore requires consecutive results.
- **VO5C enforcement** is not armed on production (bootstrap files not installed). If it is armed later, the bootstrap tree must be promoted as the pinned executor.
- Agent-side gate in `cloud-agent-deploy.sh` that refuses a release while billing migrations are pending was considered and **not** implemented; the on-VPS hook is the enforcement.
- `NOPASSWD: ALL` for `synqdrive-admin` is a pre-existing broad privilege (documented, not changed).

## 6. Non-claims

No production install, nginx change, PM2 change, migration or deploy was performed. The bootstrap is **not installed**. `CUTOVER_EXECUTION_READY` is not claimed.
