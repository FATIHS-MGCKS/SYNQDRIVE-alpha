import { test } from '@playwright/test';

/**
 * Harness-only: spec file is present on disk but registers zero runnable/listable tests.
 * Used only via SEAL-D negative-harness temp manifests.
 */
test.describe('USR-P3B4 SEAL-D zero listed tests (intentional)', () => {
  // deliberate: no test() — Playwright --list Total: 0 for this file
});