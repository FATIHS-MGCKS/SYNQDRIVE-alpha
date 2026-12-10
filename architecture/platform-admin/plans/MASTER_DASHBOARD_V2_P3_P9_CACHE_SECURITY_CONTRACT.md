# Master Dashboard V2 — cache security contract (P3 normative)

**Resolves:** R2-HIGH-005 · **Aligns with:** P2B.1/P2B.2 JWT harness (`sessionVersion`, `tokenFamily`, platform role claims)

## 1. Cache key namespace

`md:v2:{cacheNamespaceVersion}:{section}:{identityFingerprint}:{paramHash}`

| Component | Source (authoritative) |
|-----------|------------------------|
| `cacheNamespaceVersion` | Constant `2` — bump invalidates all prior keys after contract change |
| `section` | `operational` \| `executive` \| `organizations` \| `billing_snapshot` \| `technical` |
| `identityFingerprint` | `SHA256(JSON.stringify({ sub, platformRole, sessionVersion, tokenFamily, permissionFingerprint, financialDelegateScope }))` |
| `paramHash` | Stable hash of query params (timezone, window) |

**Never** cache under orgId alone for Master Admin platform scope. **Financial delegate** principals use `financialDelegateScope: BILLING_READONLY` vs `MASTER_ADMIN_FULL` — separate fingerprints.

## 2. Data classification

| Class | May cache | Invalidation |
|-------|-----------|--------------|
| Platform-global sanitized operational aggregates | Yes, per identity fingerprint | MFA step-up, role change, sessionVersion bump |
| Identity-scoped attention lists | Yes, same fingerprint | Same + org permission revocation |
| Billing KPI port responses | Yes, **60s target** (OD-MD-CACHE-POLICY) — never exceeds source freshness | Billing publish webhook + delegate grant revoke |
| Raw JWT or MFA secrets | **Forbidden** | — |

## 3. Authorization transitions

| Event | Action |
|-------|--------|
| `sessionVersion` increment (revocation) | Delete all keys matching prior fingerprint for principal |
| MFA step-up success | Bump local epoch; reject reads with old epoch |
| `platformRole` change | Full fingerprint change → natural miss |
| Billing delegate grant revoked | Delete `billing_snapshot` + `executive` financial slices |
| Account switch (`sub` change) | `clearOperationalDashboardCache()` (P2B.2 pattern) |

## 4. Cross-replica invalidation

Redis keys are shared. **Generation fence:** each section payload includes `cacheGeneration` monotonic per section stored in Redis `md:v2:gen:{section}`.

On invalidation event, writer `INCR md:v2:gen:{section}`; readers reject payload when `payload.cacheGeneration < currentGen`.

Invalidation publish failure → fail-closed: next read bypasses cache (do not serve stale across revocation).

## 5. Adversarial scenarios (acceptance P3-CACHE-01 extended)

| Scenario | Expected |
|----------|----------|
| Stale sessionVersion | Cache miss; 401 if token revoked |
| Concurrent permission revocation | Generation bump; no stale privileged payload |
| Billing delegate reads after revoke | Miss + BLOCKED or 403 on port |
| Shared entry with weaker principal | Impossible — fingerprint includes role + delegate scope |
| Account switching | Prior principal keys not reused |

## 6. Introducing PR

**P3-PR4** implements; tests in `master-dashboard-cache-security.p3.spec.ts` (planned at P3-PR4, not pre-admission executable).

## 7. Target cache durations (OD-MD-CACHE-POLICY — Owner approved with modifications)

Targets prioritize **system load reduction**; they are **not** permission to override stricter source freshness or signal TTL requirements.

| Surface | Target `maxStale` | Notes |
|---------|-------------------|-------|
| Financial KPIs | **60s** | Billing port + executive financial slices |
| Organization KPIs | **60s** | Org lifecycle / attention aggregates |
| User statistics | **60s** | Identity/membership metrics |
| Vehicle statistics | **60s** | Fleet readiness summaries |
| Technical status | **15–30s** | Bounded by operational signal freshness |
| Critical incidents | **immediate invalidation** | Authoritative incident/event available → bypass cache |

**Fail-closed invalidation (mandatory):** authorization revocation, `sessionVersion` bump, MFA/step-up, security events, billing delegate revoke → **immediate** cross-replica invalidation (generation fence + delete-by-fingerprint); never serve stale privileged payloads.