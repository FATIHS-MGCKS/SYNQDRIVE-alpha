import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertGhTokenPresent,
  GH_TOKEN_ACTIONS_HINT,
} from './moi-gh-readonly.mjs';

test('assertGhTokenPresent matches hosted Actions failure hint', () => {
  const saved = process.env.GH_TOKEN;
  delete process.env.GH_TOKEN;
  try {
    assert.throws(() => assertGhTokenPresent(), (err) => {
      assert.ok(err.message.includes('GH_TOKEN required'));
      assert.ok(err.message.includes(GH_TOKEN_ACTIONS_HINT));
      return true;
    });
  } finally {
    if (saved !== undefined) process.env.GH_TOKEN = saved;
  }
});