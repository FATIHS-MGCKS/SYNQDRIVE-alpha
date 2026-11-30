# P2A-R2 consolidated architectural remediation — 2026-11-30

Status: **IMPLEMENTED on PR #2547** (`cursor/master-dashboard-p2a-status-safety-90d9`). Prior R2 PASS declarations are **superseded**. Not merged, deployed, or production-verified.

## Scope

Single coherent correction for independent acceptance audit blockers **B1–B7** and test gaps **T1–T4**, superseding isolated boolean patches.

## Blocker closure (summary)

| ID | Closure |
|----|---------|
| B1/B4/B6 | DTO `observations` carry composition flags (`monitoringCollectedInComposition`, `incidentsListComplete`, source observed-at fields). Client evaluation input honors flags; replica readiness scope; no fabricated monitoring pass. HEALTHY requires genuine evaluator aggregate or server-attested healthy clear for display-only retention only. |
| B2 | `verificationState` VERIFIED \| REFRESHING \| UNVERIFIED replaces `compositionVerifiedUntilRefetch`; superseded inflight invalidates current verification; projection exposes attested vs current verification. |
| B3 | `last-known:{component}` display seeds; no `legacy-retained:*` component inference. |
| B4 | Composer emits explicit observation timestamps; client merges multi-source retained signals. |
| B5 | `signalAuthoritativelyResolved` gated on `platformHealth` module errors only; unrelated billing does not block queue recovery. |
| B6 | No false HEALTHY from replica-only incomplete coverage; platform-ops healthy spec uses resilience fixture without synthetic warning incidents. |
| B7 | `origin/main` merged; `PROGRESS_LEDGER.md` conflict resolved append-only. |

## Acceptance tests (T1–T4)

- `operational-projection.r2.test.ts`: explicit `compositionCtx` provenance (no ms-equality default); backend-shaped `dto()` observations; R2-01..R2-16 matrix; session isolation; verification state helpers.
- Dashboard consumer suite: **62/62** vitest (render + nav badges + presentation).
- Backend: platform-operational-status mirror **4/4**; platform-ops + platform-dashboard + evaluation **47/47**.

## Owner policy (explicit)

- **Monitoring live composition:** `monitoringCollectedInComposition: false` on dashboard composer until owner arms a live monitoring observation producer path (no invented TTL).
- **Platform-wide queue/readiness scope:** client evaluation keeps `readinessScope: 'replica'` until owner documents platform-scope verification for HEALTHY.

## Validation (local agent VM)

| Gate | Result |
|------|--------|
| `frontend` dashboard vitest | 62/62 PASS |
| Backend platform regression matrix | 47/47 PASS |
| Shared mirror sync spec | 4/4 PASS |
| `backend` / `frontend` production build | PASS |
| `dist/src/main.js` | present |
| `validate-module-registry.sh` | PASS |

Exact-head GitHub CI: pending post-push on PR #2547.

## Non-goals (this remediation)

- No R3 implementation.
- No merge or deploy.