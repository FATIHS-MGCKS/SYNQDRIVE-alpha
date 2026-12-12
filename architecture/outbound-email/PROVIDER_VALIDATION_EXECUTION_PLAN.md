# EMI — Provider validation execution plan

**Binding:** Initial plan **Resend Free** (OD-003). **No paid upgrade** without Owner approval. **No provider mutations** during P2 planning PR.

## Authorization gates

| Gate | Authorized by | Permitted actions |
|------|---------------|-------------------|
| **PV-G0** | None (default) | Read-only API diagnostics; unit tests with mocks |
| **PV-G1** | Owner explicit message in implementation task | Register **sandbox/test** domains within Free 3-domain cap |
| **PV-G2** | Owner + DSRG separate | Production DNS on customer-controlled domain |

## Validation matrix execution (P8-S4)

| Step | Validates | Evidence |
|------|-----------|----------|
| V-01 | Platform sender send + delivery | Resend dashboard + `OutboundEmail` ledger |
| V-02 | Webhook signature + event types | Svix verification logs |
| V-03 | Domain DNS verify flow | DNS record screenshots (redacted) |
| V-04 | CUSTOM_DOMAIN From + Reply-To | Message headers |
| V-05 | Bounce → suppression | Test bounce address per provider docs |
| V-06 | Capacity at 3rd domain | Admission error surfaces (org + master) |
| V-07 | Optional customer domain | PV-G2 only |

Reference: [`PROVIDER_VALIDATION_MATRIX.md`](PROVIDER_VALIDATION_MATRIX.md).

## Fail-closed rules

- If Free cap blocks pilot tenant: **do not** auto-upgrade; surface Master EMC capacity + queue hold (OD-003).
- If webhook secret missing in staging: treat as **SEC-007** config defect — not bypass in cert environment.

## Rollback

Delete test domains via Master EMC (post-implementation) only under PV-G1 authorization; document domain list in evidence folder.