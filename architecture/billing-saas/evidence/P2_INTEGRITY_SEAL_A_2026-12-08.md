# P2 Integrity Seal-A (2026-12-08)

## Scope

Bounded hardening for independent review findings R01–R07 on PR #2566. No P3–P7
feature work. Production rollout remains **BLOCKED**.

## R01 — deadline and connection safety

- Single monotonic 750 ms budget spans connect, advisory try-lock polling, Serializable
  work, COMMIT, unlock and discard paths.
- Advisory lock polling and authoritative statements share the deadline-aware client proxy.
- COMMIT failures discard the connection and surface `503 PRICEBOOK_MUTATION_OUTCOME_UNKNOWN`
  without a definitive business rejection.
- PgBouncer transaction pooling incompatibility is documented on the dedicated mutation pool;
  URL parameter stripping does not imply a direct physical session.

## R02 — strict payload-v2 validation

- Migration `20261208140000_billing_pricebook_p2_seal_a_payload_validation` replaces the
  CHECK with `billing_price_version_published_payload_v2_valid(...) IS TRUE` semantics.
- Rejects missing keys, JSON nulls, wrong types, contradictory NONE/STRIPE fields and
  idempotency mismatches.

## R03 — database integrity

- Seal-A blocks setting `published_at` outside the authoritative publish path using
  transaction-local `synqdrive.pricebook.publish_version_id`.
- `ACTIVE` rows require `published_at` via table CHECK.

## R04 — archive and tier references

- Archive admission counts tier-id, command, and unresolved outbox/delivery references in
  addition to direct `priceVersionId` FK paths.
- Draft tier replacement rejects commercially referenced tier identities
  (`TIER_IDENTITY_REFERENCED`).
- Normalized durable-reference RESTRICT FKs remain a **P3** activation boundary.

## R05 — command admission

- `createDraft` / price-book creation require **ACTIVE** catalog products and ACTIVE books.
- Currency must be a three-letter code.

## R06 — outbox immutability and isolation

- Existing `billing_domain_event_outbox_immutable_payload` trigger remains authoritative for
  payload identity.
- Payload-v2 publish facts still insert **without** delivery rows; `billing.primary` claims
  deliveries only.

## R07 — VO-5B investigation

- Failing job: `vo5c-p4a-offboard.http-security.postgres.integration.spec.ts` cross-claim case.
- Root cause: `RolesGuard` rejects `platformRole=USER` before
  `MasterVehicleOffboardAdmissionGuard` and returns unstructured `403` (no `body.code`).
- **Same `RolesGuard` on `origin/main`**; not introduced by P2 billing diff.
- Out of P2 scope per restriction against unrelated Vehicle Onboarding changes.

## Certification additions

- `pricebook-p2-seal-a.postgres.integration.spec.ts` (R01–R06 additive PostgreSQL cases).
- `pricebook-p2-outbox-isolation.contract.spec.ts` (repository/trigger contract reads).