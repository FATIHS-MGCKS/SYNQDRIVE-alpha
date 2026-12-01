import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const REPOSITORY_ROOT = resolve(__dirname, '../../../../');

describe('master dashboard P2B3 deadline budget shared mirror', () => {
  it('keeps p2b3-deadline-budget.config.ts text-identical', () => {
    expect(
      readFileSync(
        resolve(REPOSITORY_ROOT, 'backend/src/synq/master-dashboard/p2b3-deadline-budget.config.ts'),
        'utf8',
      ).replace(/\r?\n$/, ''),
    ).toBe(
      readFileSync(
        resolve(REPOSITORY_ROOT, 'shared/master-dashboard/p2b3-deadline-budget.config.ts'),
        'utf8',
      ).replace(/\r?\n$/, ''),
    );
  });
});