import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

export const SANDBOX_ORG_METADATA_KEY = 'synqdriveOrganizationId';
export const SANDBOX_TEST_ORG_ID = 'org-sandbox-billing-e2e';

const FIXTURES_DIR = resolve(__dirname, '__fixtures__', 'stripe-sandbox', 'events');

export interface StripeSandboxEventFixture {
  id: string;
  object: 'event';
  type: string;
  created: number;
  livemode: false;
  data: {
    object: Record<string, unknown>;
  };
}

export function loadStripeSandboxFixture(filename: string): StripeSandboxEventFixture {
  const path = resolve(FIXTURES_DIR, filename);
  if (!existsSync(path)) {
    throw new Error(`Stripe sandbox fixture not found: ${filename}`);
  }
  const raw = JSON.parse(readFileSync(path, 'utf8')) as StripeSandboxEventFixture;
  if (raw.livemode !== false) {
    throw new Error(`Fixture ${filename} must be test mode (livemode: false)`);
  }
  return raw;
}

export function withSandboxOrgMetadata(
  fixture: StripeSandboxEventFixture,
  organizationId = SANDBOX_TEST_ORG_ID,
): StripeSandboxEventFixture {
  const object = fixture.data.object;
  const metadata =
    typeof object.metadata === 'object' && object.metadata !== null
      ? { ...(object.metadata as Record<string, string>) }
      : {};

  return {
    ...fixture,
    data: {
      object: {
        ...object,
        metadata: {
          ...metadata,
          [SANDBOX_ORG_METADATA_KEY]: organizationId,
        },
      },
    },
  };
}

export function assertTestModeStripeKey(secretKey: string | undefined): void {
  const key = secretKey?.trim() ?? '';
  if (key.startsWith('sk_live_')) {
    throw new Error('Live Stripe keys are not allowed in sandbox E2E');
  }
  if (!key.startsWith('sk_test_')) {
    throw new Error('Stripe sandbox requires sk_test_* keys only — live keys are rejected');
  }
}

/** Separate Owner authorization for genuine Stripe Test Mode **writes** (STI-P2-PR-024 harness). */
export const STRIPE_TEST_MODE_WRITE_ENV = 'STRIPE_TEST_MODE_WRITE';

export interface StripeTestModeWriteAuthorization {
  authorized: boolean;
  denialReason?: string;
}

export function resolveStripeTestModeWriteAuthorization(
  env: NodeJS.ProcessEnv = process.env,
): StripeTestModeWriteAuthorization {
  const flag = env[STRIPE_TEST_MODE_WRITE_ENV]?.trim();
  if (!flag || flag === '0' || flag.toLowerCase() === 'false') {
    return {
      authorized: false,
      denialReason: `${STRIPE_TEST_MODE_WRITE_ENV} must be set to an affirmative value before Stripe Test Mode writes`,
    };
  }
  try {
    assertTestModeStripeKey(env.STRIPE_SECRET_KEY);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { authorized: false, denialReason: message };
  }
  return { authorized: true };
}

export function requireStripeTestModeWriteAuthorization(env: NodeJS.ProcessEnv = process.env): void {
  const auth = resolveStripeTestModeWriteAuthorization(env);
  if (!auth.authorized) {
    throw new Error(`Stripe Test Mode write authorization denied: ${auth.denialReason}`);
  }
}

/** Redact Stripe object ids for shareable certification evidence (prefix retained). */
export function redactStripeObjectId(id: string | null | undefined): string {
  if (!id?.trim()) {
    return 'unset';
  }
  const trimmed = id.trim();
  const underscore = trimmed.indexOf('_');
  const prefix = underscore > 0 ? trimmed.slice(0, underscore) : 'obj';
  return `${prefix}_***REDACTED***`;
}
