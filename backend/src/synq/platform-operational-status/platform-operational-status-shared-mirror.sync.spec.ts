import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPOSITORY_ROOT = resolve(__dirname, '../../../..');

const PLATFORM_OPERATIONAL_STATUS_FILES = [
  'index.ts',
  'operational-status-contract.ts',
  'operational-client-projection.ts',
  'platform-operational-evaluation.ts',
  'dashboard-incident-identity.ts',
] as const;

function readRepositoryFile(relativePath: string): string {
  return readFileSync(resolve(REPOSITORY_ROOT, relativePath), 'utf8').replace(
    /\r?\n$/,
    '',
  );
}

describe('platform operational status shared contract backend build mirror', () => {
  it.each(PLATFORM_OPERATIONAL_STATUS_FILES)(
    'keeps %s text-identical',
    (fileName) => {
      expect(
        readRepositoryFile(
          `backend/src/synq/platform-operational-status/${fileName}`,
        ),
      ).toBe(
        readRepositoryFile(`shared/platform-operational-status/${fileName}`),
      );
    },
  );
});
