import { test } from '@playwright/test';

test('USR-P3B4 SEAL-D negative harness failing assertion', async () => {
  throw new Error('seal-d-negative-harness-intentional-failure');
});