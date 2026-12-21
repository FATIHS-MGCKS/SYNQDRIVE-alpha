import { join } from 'node:path';

const CONTRACTS_REL = 'architecture/billing-saas/contracts/cbe';

/** Repository root (backend cwd parent). */
export const CBE_CONTRACTS_REPO_ROOT = join(process.cwd(), '..');

export const CBE_COMMON_DEFINITIONS_SCHEMA_ID =
  'https://synqdrive.local/architecture/billing-saas/contracts/cbe/cbe.common.definitions.v1.json';

export const CBE_SCHEMA_IDS = {
  lifecycleCommand:
    'https://synqdrive.local/architecture/billing-saas/contracts/cbe/cbe.lifecycle-command.v1.json',
  lifecycleCommandResult:
    'https://synqdrive.local/architecture/billing-saas/contracts/cbe/cbe.lifecycle-command-result.v1.json',
  subscriptionChangedOutbox:
    'https://synqdrive.local/architecture/billing-saas/contracts/cbe/cbe.outbox.subscription-changed.v1.json',
  discountProjection:
    'https://synqdrive.local/architecture/billing-saas/contracts/cbe/cbe.discount-projection.v1.json',
} as const;

export type CbeSchemaCatalogKey = keyof typeof CBE_SCHEMA_IDS;

const SCHEMA_FILES: Record<CbeSchemaCatalogKey, string> = {
  lifecycleCommand: `${CONTRACTS_REL}/cbe.lifecycle-command.v1.json`,
  lifecycleCommandResult: `${CONTRACTS_REL}/cbe.lifecycle-command-result.v1.json`,
  subscriptionChangedOutbox: `${CONTRACTS_REL}/cbe.outbox.subscription-changed.v1.json`,
  discountProjection: `${CONTRACTS_REL}/cbe.discount-projection.v1.json`,
};

const FIXTURE_FILES: Record<CbeSchemaCatalogKey, string> = {
  lifecycleCommand: `${CONTRACTS_REL}/fixtures/lifecycle-command.v1.sample.json`,
  lifecycleCommandResult: `${CONTRACTS_REL}/fixtures/lifecycle-command-result.v1.sample.json`,
  subscriptionChangedOutbox: `${CONTRACTS_REL}/fixtures/outbox.subscription-changed.v1.sample.json`,
  discountProjection: `${CONTRACTS_REL}/fixtures/discount-projection.v1.sample.json`,
};

export function cbeSchemaRelativePath(key: CbeSchemaCatalogKey): string {
  return SCHEMA_FILES[key];
}

export function cbeFixtureRelativePath(key: CbeSchemaCatalogKey): string {
  return FIXTURE_FILES[key];
}

export const CBE_COMMON_DEFINITIONS_RELATIVE_PATH = `${CONTRACTS_REL}/cbe.common.definitions.v1.json`;