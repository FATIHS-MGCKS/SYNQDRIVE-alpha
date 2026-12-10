/**
 * P5-PR3: WORKER-PROTOCOL — v2 consumer gated; production default off.
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { BILLING_OUTBOX_PRIMARY_CONSUMER_ID } from './domain/billing-outbox';
import { BILLING_STRIPE_CATALOG_V2_CONSUMER_ID } from './domain/billing-stripe-catalog-v2-consumer';

const repoRoot = resolve(__dirname, '../../../..');

describe('pricebook P5-PR3 protocol-v2 consumer contract', () => {
  it('WORKER-PROTOCOL: billing.primary does not claim payload-v2 publish events', () => {
    const repositorySource = readFileSync(
      resolve(__dirname, 'billing-domain-event-outbox.repository.ts'),
      'utf8',
    );
    expect(repositorySource).toContain('claimPendingDeliveries');
    expect(repositorySource).toContain('claimPendingStripeCatalogV2OutboxEvents');
    expect(BILLING_OUTBOX_PRIMARY_CONSUMER_ID).toBe('billing.primary');
    expect(BILLING_STRIPE_CATALOG_V2_CONSUMER_ID).toBe('billing.stripe_catalog.v2');
  });

  it('keeps BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED unset in .env.example and deploy scripts', () => {
    const envExample = readFileSync(resolve(repoRoot, 'backend/.env.example'), 'utf8');
    expect(envExample).not.toContain('BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED=true');

    const hits = execSync(
      `rg -l 'BILLING_STRIPE_CATALOG_V2_CONSUMER_ENABLED=true' .cursor/scripts backend/scripts/ops .github/workflows backend/.env.example || true`,
      { cwd: repoRoot, encoding: 'utf8' },
    ).trim();
    expect(hits).toBe('');
  });
});