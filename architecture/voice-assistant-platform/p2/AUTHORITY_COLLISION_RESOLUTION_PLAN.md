# VAI P2 — Authority collision resolution plan

**AUTHORITY_COLLISION_PLAN_COVERAGE=6/6**

| COL | Resolution in plan | Phases | Acceptance |
|-----|-------------------|--------|------------|
| COL-01 | VoiceConversation canonical; CC projection read-only | E-04, I-01 | Postgres projection integration tests green |
| COL-02 | Billing/Stripe SSOT; Voice Usage Ledger reconcile | D-01,D-04 | No duplicate SKU writes; reconciliation tests |
| COL-03 | Single webhook audit store | A-04, I-02 | Migration + dual-write window tests |
| COL-04 | ProviderAdapter SSOT; retire legacy service | B-02 | Deprecation checklist |
| COL-05 | controlPlane admin replaces admin.overview | C-02, F-P3-004 | Dead path removal |
| COL-06 | Booking via `VOICE_BOOKING_READ_PORT`; writes via Rental | A-03, F-02,F-03 | No BookingsService in Core MCP |