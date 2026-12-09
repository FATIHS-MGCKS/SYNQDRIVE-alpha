# P3-PR2 commercial reference integrity evidence

| Field | Value |
|---|---|
| Phase | P3-PR2 |
| Branch | `cursor/billing-p3-restrict-fk-guards-42a5` |
| Base | `main` @ `55b5ea0e42ef2e11f17aa5db4b6ad9150a0561b7` (post–#2574) |
| Migration | `20261209120000_billing_pricebook_p3_commercial_reference_integrity` |

## Matrix coverage (disposable PostgreSQL)

| Case | Spec |
|---|---|
| REF-SUB | `pricebook-p3-commercial-reference.postgres.integration` |
| REF-ITEM-V / REF-ITEM-T | same |
| REF-USAGE-V / REF-USAGE-T | same |
| REF-OVERRIDE | same |
| REF-MAPPING | same |
| REF-OUTBOX-PARENT | publish + release trigger |
| REF-COMMAND | manual guard + COMPLETED release |
| REF-OUTBOX-DELIVERY | delivery guard + DELIVERED release |
| CONC-PUBLISH-DELETE (partial) | archived draft delete guard |

## Gates

- `test:billing:pricebook-publish:postgres` (expanded)
- `pricebook-p3-guard-reference.schema`
- `production-database-guard` (manifest regen for `package.json`)

## Independent review

Pending distinct reviewer PASS before autonomous merge.