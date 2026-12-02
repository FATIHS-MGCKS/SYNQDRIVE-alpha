import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPOSITORY_ROOT = resolve(__dirname, '../../../../');

describe('master dashboard consumer-safe-error-contract shared mirror', () => {
  it('keeps consumer-safe-error-contract.ts text-identical', () => {
    expect(
      readFileSync(
        resolve(REPOSITORY_ROOT, 'backend/src/synq/master-dashboard/consumer-safe-error-contract.ts'),
        'utf8',
      ).replace(/\r?\n$/, ''),
    ).toBe(
      readFileSync(
        resolve(REPOSITORY_ROOT, 'shared/master-dashboard/consumer-safe-error-contract.ts'),
        'utf8',
      ).replace(/\r?\n$/, ''),
    );
  });
});