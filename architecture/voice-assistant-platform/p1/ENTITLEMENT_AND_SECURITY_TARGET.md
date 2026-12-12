# VAI P1 — Entitlement, security & protection (Owner-consolidated)

**Binding:** ODC-VAI-003 (**C** Addon + RBAC), ODC-VAI-002 (**E** self-service activation), ODC-VAI-COM-13 (**C+** Security & Protection Center), ODC-VAI-COM-04 (**C+** budgets).

**Mandatory remediation path:** VAI-F-P1-001 — server-side `addon.voice_agent` at **every** execution boundary.

**Trial vs regular add-on:** Limited trial eligibility (COM-02) **≠** canonical `addon.voice_agent` entitlement — **no business writes** from trial-only access (Owner ODC-VAI-003).

## Entitlement gate (target)

```
Request → Org lifecycle ACTIVE → User/membership → Permission (voice.*) 
       → Platform entitlement resolver (addon.voice_agent) 
       → VoiceSubscription / trial allowance 
       → Protection (budget, concurrency) 
       → Handler
```

| Boundary | Gate required |
|----------|---------------|
| Tenant voice HTTP | **yes** — composable guard |
| Inbound webhook | org resolve + entitlement (even if provider connected) |
| Outbound call API | yes |
| MCP `/mcp/voice` | yes + separate bearer (document JWT-exempt path F-P2-010) |
| Provisioning jobs | yes |
| Master control-plane | MASTER_ADMIN + step-up for mutations |

**Inactive entitlement:** block new calls; allow read-only diagnostics per policy.

## Security properties + regression proof

| Property | Target proof |
|----------|--------------|
| Tenant isolation | Extend org-scoping specs (fix VAI-F-P1-003 fixtures) + voice tenant isolation security suites |
| IDOR on org routes | Characterization per controller |
| Webhook authenticity | Twilio HMAC + EL HMAC tests; prod fail-closed (F-P2-011) |
| MCP prompt injection | Tool allowlist + write confirmation |
| Audit | `VoiceProtectionAuditEvent` + master provisioning audit |

## Voice Security & Protection Center (COM-13 C+)

Master-configurable policies: concurrency, max duration, destination restrictions, outbound authorization, rate limits, trial abuse, prompt-injection defenses, kill switches. **Hard platform safety limits** cannot be overridden by package or org commercial config.

## Provider budget enforcement (COM-04 C+)

Global/platform, package, organization, and trial budgets; warning thresholds; **atomic reservation** for concurrent calls; block new cost-generating ops at hard limits; estimated vs reconciled cost labeling.

Security certification **≠** green P2B.5 alone — dedicated Voice gate (VAI-F-P1-004 proposal).