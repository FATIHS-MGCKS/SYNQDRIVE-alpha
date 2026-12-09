# P4-PR1 assignable authority — evidence

| Item | Value |
|------|--------|
| Base | `main` @ `87bc9e6b3f3d2e47072c71b83ecd46186f849ce0` |
| Matrix | RC-14, OWN-10 (validator only) |

## Verification

- `pricebook-p4-assignable.postgres.integration` — DRAFT/cancelled futures → `PRICE_VERSION_NOT_ASSIGNABLE`; published ACTIVE admits
- `pricebook-p4-assignable.http-security` — master subscription `PATCH price-version` propagates assignability failures
- `subscription-lifecycle.service.spec` — activation assignability regression

## Queued

- P4-PR2 — transactional assignment outbox / S-6
- P4-PR3 — HTTP DELETE + runtime attestation