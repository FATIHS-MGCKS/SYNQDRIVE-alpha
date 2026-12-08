import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BillingDomainEventOutboxRepository } from './billing-domain-event-outbox.repository';
import { BILLING_OUTBOX_PRIMARY_CONSUMER_ID } from './domain/billing-outbox';

describe('P2 Seal-A outbox consumer isolation (contract)', () => {
  it('documents that billing.primary only claims delivery rows', () => {
    const source = readFileSync(
      resolve(__dirname, 'billing-domain-event-outbox.repository.ts'),
      'utf8',
    );
    expect(source).toContain('billingDomainEventOutboxDelivery.findMany');
    expect(source).not.toContain("eventType: 'billing.price_version.published'");
  });

  it('preserves payload-v2 publish path without enqueue fanout deliveries', () => {
    const authoritySource = readFileSync(
      resolve(__dirname, 'pricebook-mutation-authority.service.ts'),
      'utf8',
    );
    expect(authoritySource).toContain('P2 protocol isolation: no delivery row is created');
    expect(authoritySource).not.toContain('billingDomainEventOutboxDelivery');
  });

  it('keeps legacy consumer id stable for delivery claim queries', () => {
    expect(BILLING_OUTBOX_PRIMARY_CONSUMER_ID).toBe('billing.primary');
    expect(typeof BillingDomainEventOutboxRepository.prototype.claimPendingDeliveries).toBe(
      'function',
    );
  });

  it('requires immutable payload trigger on billing_domain_event_outbox', () => {
    const migration = readFileSync(
      resolve(
        __dirname,
        '../../../prisma/migrations/20260715210000_billing_usage_ledger_outbox_schema/migration.sql',
      ),
      'utf8',
    );
    expect(migration).toContain('billing_domain_event_outbox_immutable_payload');
    expect(migration).toContain('payload is immutable');
  });
});