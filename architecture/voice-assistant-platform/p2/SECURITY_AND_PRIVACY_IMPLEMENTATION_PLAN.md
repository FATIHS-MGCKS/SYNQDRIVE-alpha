# VAI P2 — Security and privacy implementation plan

**SECURITY_PROTECTION_PLAN_COMPLETE=YES** · **PRIVACY_RETENTION_PLAN_COMPLETE=YES**

## Security (COM-13, ODC-007)

- Tenant isolation tests extended (**A-02**, G-05).
- Webhook HMAC + replay protection (**B-01**).
- MCP token scope + rate limits (**F-01**).
- Protection module: concurrent calls, duration, destinations (**G-01**).
- Global/org kill switches (**G-02**).
- Trial abuse scenarios (**G-04**).

## Privacy (ODC-VAI-006)

- Recording **disabled by default**; org cannot exceed platform max retention without legal workflow (**G-03**).
- DSR hooks via platform data governance (**G-03**, VAI-DEP-12).
- **No fixed retention day counts** in plan — parameters via Pricebook/platform policy + legal review gate.

## Hard limits

Commercial allowances cannot override hard safety limits (COM-13, COM-04).