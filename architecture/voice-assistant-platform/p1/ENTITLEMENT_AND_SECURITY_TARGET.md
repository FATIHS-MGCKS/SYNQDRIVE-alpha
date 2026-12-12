# VAI P1 — Entitlement and security target

**Mandatory remediation path:** VAI-F-P1-001 — server-side `addon.voice_agent` at **every** execution boundary.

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

Security certification **≠** green P2B.5 alone — dedicated Voice gate (VAI-F-P1-004 proposal).