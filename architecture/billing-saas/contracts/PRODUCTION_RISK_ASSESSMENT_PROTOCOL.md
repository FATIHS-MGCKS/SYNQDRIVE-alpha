# P1R — Production risk assessment (read-only; F10 / rollout gate)

**Not executed during P1 integrity seal.** **Mandatory before P2 implementation rollout decisions** (not deferred to P7).

## Authorization

Separate explicit owner attestation: `BILLING_P1R_PRODUCTION_READ_ONLY_AUTHORIZED=1` in deploy/runbook ticket. Agent/cloud automation MUST NOT run P1R without owner instruction.

## Scope

| In scope | Out of scope |
|----------|--------------|
| Read-only SQL against production Postgres replica or approved session | Mutations, migrations, feature flags |
| Stripe runtime mode + account id fingerprint (env metadata only) | Secret values, live Stripe writes |
| Redacted counts + sample ids in evidence | Full PII export |

## Runtime Stripe (no credentials)

| Check | Source |
|-------|--------|
| `stripeMode` | deployment env / health admin endpoint |
| Account id prefix | configured `STRIPE_ACCOUNT_ID` fingerprint |
| Worker last error | metrics or read-only log grep |

Document **locally prevented** operations (validators, IAM) vs **provider-autonomous** invoicing on existing active Stripe subscriptions.

## Read-only queries (exact)

Replace `:org` only when scoping; run as read-only role.

### PR-1 — DRAFT subscription references (RC-14)

```sql
SELECT s.id, s.organization_id, s.price_version_id, pv.status
FROM billing_subscriptions s
JOIN billing_price_versions pv ON pv.id = s.price_version_id
WHERE pv.status = 'DRAFT'
LIMIT 100;
```

```sql
SELECT si.id, si.subscription_id, si.price_version_id, pv.status
FROM billing_subscription_items si
JOIN billing_price_versions pv ON pv.id = si.price_version_id
WHERE pv.status = 'DRAFT'
LIMIT 100;
```

### PR-2 — Published invalid tiers

```sql
SELECT pv.id, pv.price_book_id, pv.status, pv.published_at
FROM billing_price_versions pv
WHERE pv.published_at IS NOT NULL
  AND EXISTS (
    SELECT 1 FROM billing_price_tiers t
    WHERE t.price_version_id = pv.id AND t.unit_price_cents IS NULL
  );
```

### PR-3 — Future ACTIVE vs live subscription usage

```sql
SELECT pv.id, pv.effective_from, count(s.id)
FROM billing_price_versions pv
LEFT JOIN billing_subscriptions s ON s.price_version_id = pv.id
WHERE pv.status = 'ACTIVE' AND pv.effective_from > now()
GROUP BY pv.id;
```

### PR-4 — Overlapping billable windows

```sql
SELECT price_book_id, count(*) AS active_billable_now
FROM billing_price_versions
WHERE status = 'ACTIVE'
  AND effective_from <= now()
  AND (effective_to IS NULL OR effective_to > now())
GROUP BY price_book_id
HAVING count(*) > 1;
```

### PR-5 — Historical mutation anomalies

```sql
SELECT id, price_book_id, published_at, effective_from, updated_at
FROM billing_price_versions
WHERE published_at IS NOT NULL
  AND (published_at > effective_from + interval '1 day' OR published_at IS NULL);
```

(rows with impossible `published_at` cleared would be empty if integrity holds)

### PR-6 — Stripe mapping / sync risk

```sql
SELECT m.id, m.price_version_id, m.stripe_mode, m.mapping_status, pv.status
FROM billing_stripe_catalog_mappings m
JOIN billing_price_versions pv ON pv.id = m.price_version_id
WHERE m.mapping_status IN ('SYNCED', 'PARITY_VERIFIED')
  AND pv.status = 'ARCHIVED';
```

### PR-7 — Scheduled commands referencing versions

```sql
SELECT id, subscription_id, price_version_id, valid_from, status
FROM billing_subscription_items
WHERE valid_from > now()
LIMIT 200;
```

(include durable outbox rows for `billing.price_version.published` stuck `PENDING` if table exists)

### PR-8 — Org overrides on unpriced / draft versions

```sql
SELECT o.id, o.price_version_id, pv.status
FROM billing_organization_price_overrides o
JOIN billing_price_versions pv ON pv.id = o.price_version_id
WHERE pv.status IN ('DRAFT', 'ARCHIVED');
```

## Containment recommendations (document only)

| Finding | Recommendation |
|---------|----------------|
| PR-1 count > 0 | Prioritize P4 assignable validator; block new DRAFT assignments in runbook |
| PR-2 count > 0 | Freeze new publishes until corrective versions |
| PR-4 count > 0 | Data review before P2 supersede deploy |
| PR-6 with active subs | Do not run stale-mapping disable scripts; P5 F06 policy |
| Stripe LIVE + flat mappings on multi-tier books | Hold orchestrator until P5 parity |

## Evidence artifact

`architecture/billing-saas/evidence/P1R_PRODUCTION_RISK_YYYY-MM-DD.md` — counts, redacted ids, containment text, operator sign-off.