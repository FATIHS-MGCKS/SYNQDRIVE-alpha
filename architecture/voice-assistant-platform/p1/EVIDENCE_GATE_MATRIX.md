# VAI P1 — Evidence gate matrix (deferrals preserved)

**Owner decision:** `VAI-OD-P0-DEFERRAL-01` — **no waivers**.

| Deferral | Decisions affected | Class |
|----------|-------------------|--------|
| DEFERRAL-01 production_voice_env | ODC-VAI-002, master implementation plan | **BLOCKED_PARTIAL** |
| DEFERRAL-02 production_voice_db_counts | Data migration, adoption metrics | **BLOCKED_PARTIAL** |
| DEFERRAL-03 provider_live_inventory | **ODC-VAI-001** binding topology | **BLOCKED** |
| DEFERRAL-04 productive_pstn_e2e | Production NO-GO supersession | **BLOCKED** |
| DEFERRAL-05 stripe_voice_sku_mapping | COM implementation, ODC-VAI-005 | **BLOCKED** |
| DEFERRAL-06 master_admin_live_screenshots | ODC-VAI-004 final UX acceptance | **BLOCKED_PARTIAL** |

## Read-only verification requests (separate authorization)

| ID | System | Scope | Redaction | Gate |
|----|--------|-------|-----------|------|
| RO-VAI-01 | Production VPS | Env **key names** + flag booleans | No secrets | Before IMP plan |
| RO-VAI-02 | Production DB | Aggregate voice table counts | No PII | Before migration |
| RO-VAI-03 | Twilio/EL APIs | Read inventory | No auth tokens in repo | Before ODC-VAI-001 approval |
| RO-VAI-04 | Stripe dashboard | Voice SKU mapping read | No secret keys | Before paid launch design lock |
| RO-VAI-05 | Staging Master FE | Playwright screenshots | Sanitized data | Before UX sign-off |

**Not authorized under P1 operation.**