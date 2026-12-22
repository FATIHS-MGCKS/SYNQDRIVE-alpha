import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CBE_CONTRACTS_REPO_ROOT,
  CBE_OUTBOX_SUBSCRIPTION_CHANGED_V1,
  type CbeSchemaCatalogKey,
  cbeFixtureRelativePath,
  getCbeSchemaValidator,
  validateCbePayload,
} from '../index';

function readJson(relativeFromRepoRoot: string): unknown {
  return JSON.parse(readFileSync(join(CBE_CONTRACTS_REPO_ROOT, relativeFromRepoRoot), 'utf8')) as unknown;
}

const SEALED_KEYS: CbeSchemaCatalogKey[] = [
  'lifecycleCommand',
  'lifecycleCommandResult',
  'subscriptionChangedOutbox',
  'discountProjection',
];

function fixtureMatchesNoStripeSubAggregateId(fixture: unknown): void {
  if (!fixture || typeof fixture !== 'object') {
    return;
  }
  const aggregateId = (fixture as { aggregateId?: string }).aggregateId;
  if (aggregateId) {
    expect(aggregateId).not.toMatch(/^sub_/);
  }
}

describe('SUB-P2-PR-001 CBE sealed contracts (AJV)', () => {
  it.each(SEALED_KEYS)('validates positive fixture for %s', (key) => {
    const fixture = readJson(cbeFixtureRelativePath(key));
    fixtureMatchesNoStripeSubAggregateId(fixture);
    expect(validateCbePayload(key, fixture)).toBe(true);
  });

  it('CAT-01: rejects outbox payload when aggregateId is Stripe sub_*', () => {
    const base = readJson(cbeFixtureRelativePath('subscriptionChangedOutbox')) as Record<string, unknown>;
    const invalid = {
      ...base,
      aggregateId: 'sub_1NxYzStripeSubscriptionId',
      schemaVersion: CBE_OUTBOX_SUBSCRIPTION_CHANGED_V1,
    };
    expect(validateCbePayload('subscriptionChangedOutbox', invalid)).toBe(false);
    const validate = getCbeSchemaValidator('subscriptionChangedOutbox');
    expect(validate.errors?.length).toBeGreaterThan(0);
  });

  it('rejects lifecycle command missing required schemaVersion', () => {
    const fixture = readJson(cbeFixtureRelativePath('lifecycleCommand')) as Record<string, unknown>;
    const { schemaVersion: _removed, ...invalid } = fixture;
    expect(validateCbePayload('lifecycleCommand', invalid)).toBe(false);
  });

  it('rejects webhook lifecycle command without stripeEventId', () => {
    const fixture = readJson(cbeFixtureRelativePath('lifecycleCommand')) as Record<string, unknown>;
    const invalid = {
      ...fixture,
      eventOrigin: 'WEBHOOK',
    };
    delete (invalid as { stripeEventId?: string }).stripeEventId;
    expect(validateCbePayload('lifecycleCommand', invalid)).toBe(false);
  });

  it('rejects discount projection with unknown operation', () => {
    const fixture = readJson(cbeFixtureRelativePath('discountProjection')) as Record<string, unknown>;
    const invalid = { ...fixture, operation: 'NOT_A_REAL_OP' };
    expect(validateCbePayload('discountProjection', invalid)).toBe(false);
  });

  it('rejects discount projection missing revision', () => {
    const fixture = readJson(cbeFixtureRelativePath('discountProjection')) as Record<string, unknown>;
    const { revision: _removed, ...invalid } = fixture;
    expect(validateCbePayload('discountProjection', invalid)).toBe(false);
  });
});