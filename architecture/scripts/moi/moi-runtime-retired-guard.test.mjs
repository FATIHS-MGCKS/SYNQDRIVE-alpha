import test from 'node:test';
import assert from 'node:assert/strict';
import { assertMoiRuntimeAllowed } from './moi-runtime-retired-guard.mjs';

test('runtime guard blocks by default', () => {
  const saved = process.env.MOI_RUNTIME_TEST_OPT_IN;
  delete process.env.MOI_RUNTIME_TEST_OPT_IN;
  try {
    assert.throws(() => assertMoiRuntimeAllowed('test'), /RETIRED/);
  } finally {
    if (saved !== undefined) process.env.MOI_RUNTIME_TEST_OPT_IN = saved;
  }
});

test('runtime guard allows explicit test opt-in', () => {
  process.env.MOI_RUNTIME_TEST_OPT_IN = '1';
  assert.doesNotThrow(() => assertMoiRuntimeAllowed('test'));
  delete process.env.MOI_RUNTIME_TEST_OPT_IN;
});