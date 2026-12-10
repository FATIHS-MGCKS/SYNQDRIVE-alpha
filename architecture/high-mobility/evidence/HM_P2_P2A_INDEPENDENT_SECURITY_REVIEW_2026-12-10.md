# HM-P2 P2-A independent security review

| Field | Value |
|-------|-------|
| **Reviewer role** | Independent P2-A security reviewer (did **not** author PR [#2591](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2591)) |
| **Reviewer agent** | `bc-9cdd873f-a491-5351-95c8-a96b22039f6f` |
| **Author agent (PR #2591)** | `bc-4848bfcf-a993-5c08-a5b1-69871bce4ad4` |
| **Reviewed subject** | PR [#2591](https://github.com/FATIHS-MGCKS/SYNQDRIVE-alpha/pull/2591) |
| **Substantive implementation SHA** | `dca3ace60522e4243bee767eb6965363bf7eaac2` |
| **Remote PR HEAD @ review** | `754547a55ce34fa8f91e91ff650a48d6ba8ea084` |
| **Plan pin** | `f64c6ad6fec994689f202c7781cef9c6d46475d9` |
| **Review date** | 2026-12-10 (Europe/Berlin) |
| **Scope** | Webhook ingress hardening, config/env safety guards, org offboarding live fleet DELETE protection — **P2-A partial** only |

---

## VERDICT: **PASS**

Security-relevant changes in PR #2591 materially improve fail-closed behaviour for HM-F-008 and HM-F-014 within the declared P2-A slice. No unresolved **HIGH** or **CRITICAL** security issues remain **in the changed attack surface** of this PR. Residual gaps are explicitly deferred to P2-B+ per plan and implementation evidence.

**Does not authorize:** production deploy, credentialed simulator, sandbox fleet certification, closure of HM-F-002 operational proof (P8), or full NC-03/SE-03..SE-05 compliance.

---

## Review method

1. Read master plan §3–§6 security acceptance IDs (SE-01..SE-07) and P0 webhook investigation artifacts.
2. Trace webhook verification path: controller → `resolveHmWebhookSignatureHeader` → `verifySignature` (raw body, timing-safe compare).
3. Trace config validation and boot guard: `validateHmDualAppConfig`, `HighMobilityRuntimeGuardService`.
4. Trace org offboarding HM adapter preconditions before `axios.delete` fleet calls.
5. Review unit tests for negative paths (missing secret + OAuth ready, sandbox-on-production-node).
6. Cross-check with [`P1_NORMATIVE_CONTRACTS_2026-12-10.md`](P1_NORMATIVE_CONTRACTS_2026-12-10.md) NC-02/03/05.

---

## Security control assessment (P2-A scope)

| Control | Before (P1 baseline) | After #2591 | Assessment |
|---------|----------------------|-------------|------------|
| HM-F-008 unsigned webhook when HM capable | Skip unless `NODE_ENV=production` | Reject when `oauthReady \|\| mqttReady` without secret | **IMPROVED — PASS** |
| HM-F-025 signature header | `x-hm-signature` only | `X-HM-Signature-256` preferred; legacy fallback | **IMPROVED — PASS_WITH_NOTE** |
| HM-F-002 sandbox creds on prod node | No boot validation | Critical `SANDBOX_CREDENTIALS_ON_PRODUCTION_NODE` | **IMPROVED — PASS** |
| HM-F-014 live DELETE during sandbox | No ENV/feasibility gate on adapter entry | Block sandbox + dual ENV `FAIL` | **IMPROVED — PASS** |
| HM-F-001 implicit live | Default `live` silent | Warn + critical if outbound without explicit ENV | **PARTIAL — acceptable P2-A** |
| HM-F-026 replay / delivery inbox | Absent | Still absent (deferred P2-B) | **OPEN — out of scope** |
| Webhook tenant ownership (SE-04) | VIN lookup without org guard | Unchanged | **OPEN — out of scope** |
| MQTT env coupling (HM-F-016) | Unchanged | Unchanged | **OPEN — out of scope** |

---

## Findings table

| ID | Severity | Finding | Impact | Recommendation |
|----|----------|---------|--------|----------------|
| SEC-01 | MEDIUM (deferred) | `verifySignature` still documents/uses `NODE_ENV=production` alongside `outboundCapable`; plan §3.1 rejects NODE_ENV-only security | Residual misconfiguration on non-prod nodes with partial creds | P2-B: fail-closed on any reachable webhook route when integration enabled, without NODE_ENV branch |
| SEC-02 | LOW | Legacy `x-hm-signature` still accepted when official header absent | Compatibility window; not a downgrade from verified official header | P2-B: negative tests + deprecation timeline per NC-03 |
| SEC-03 | LOW | Unsigned webhooks allowed when **no** OAuth/MQTT and **no** secret (degraded dev) | Acceptable only if endpoints are network-restricted | Document operator expectation; optional fail-closed flag at edge |
| SEC-04 | LOW | Offboarding fleet HTTP base URL not tied to `preferredOutboundApp()` | Theoretical wrong-environment call if misconfigured dual containers | Same as TR-01 — align outbound client selection |
| SEC-05 | INFO | `X-HM-Delivery` captured but not deduplicated | Replay still possible until P2-B inbox | Track HM-F-026 in next PR |

No **FAIL**-grade security blockers for merging the **P2-A** slice.

---

## Acceptance ID mapping (partial)

| ID | P2-A coverage in #2591 |
|----|-------------------------|
| SE-01 | **PARTIAL** — validation + feasibility; full disabled/sandbox/live matrix incomplete until P2-C |
| SE-02 | **PARTIAL** — config validation; no outbound mutation intercept yet |
| SE-03 | **PARTIAL** — signature header + outbound-capable fail-closed; no raw-byte negative suite / legacy rejection |
| SE-04..SE-07 | **NOT IN PR** — deferred |

---

## Merge recommendation

| Target | Recommendation |
|--------|----------------|
| **PR #2591** | **APPROVE for merge** from security lane for P2-A scope, subject to green exact-head CI on final PR HEAD and pairing with this review artifact on `main`. |
| **Operator** | Consider `HM_CONFIG_VALIDATION_FAIL_CLOSED=1` on production-bound environments after config audit. |

---

## Architecture governance (reviewer)

```
ARCHITECTURE_GOVERNANCE
- substantive_change: YES (evidence-only review artifacts)
- affected_modules: High Mobility Integration
- authority_updates: HM_P2_P2A_INDEPENDENT_SECURITY_REVIEW_2026-12-10.md (this file); EVIDENCE_INDEX append
- registry_review:
  - module: High Mobility Integration
    result: UNCHANGED
    registry_status_before: AUDIT_IN_PROGRESS
    registry_status_after: AUDIT_IN_PROGRESS
    reason: independent review evidence only
```