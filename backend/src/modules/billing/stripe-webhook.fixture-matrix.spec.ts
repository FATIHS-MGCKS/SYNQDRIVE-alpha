import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  STRIPE_BILLING_WEBHOOK_EVENT_TYPES,
  STRIPE_BILLING_WEBHOOK_FIXTURE_FILES,
} from './domain/stripe-webhook-matrix';
import { loadStripeSandboxFixture } from './stripe-sandbox.fixture.util';

const FIXTURES_DIR = resolve(__dirname, '__fixtures__', 'stripe-sandbox', 'events');

describe('STI webhook fixture matrix (ACC-F025)', () => {
  it('registers fixture files for every billing webhook event type', () => {
    for (const eventType of STRIPE_BILLING_WEBHOOK_EVENT_TYPES) {
      const files = STRIPE_BILLING_WEBHOOK_FIXTURE_FILES[eventType];
      expect(files?.length).toBeGreaterThan(0);
    }
  });

  it('loads test-mode fixtures whose type matches the matrix registry', () => {
    const seen = new Set<string>();
    for (const eventType of STRIPE_BILLING_WEBHOOK_EVENT_TYPES) {
      for (const filename of STRIPE_BILLING_WEBHOOK_FIXTURE_FILES[eventType]) {
        const path = resolve(FIXTURES_DIR, filename);
        expect(existsSync(path)).toBe(true);
        const fixture = loadStripeSandboxFixture(filename);
        expect(fixture.type).toBe(eventType);
        expect(fixture.livemode).toBe(false);
        seen.add(filename);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(STRIPE_BILLING_WEBHOOK_EVENT_TYPES.length);
  });
});