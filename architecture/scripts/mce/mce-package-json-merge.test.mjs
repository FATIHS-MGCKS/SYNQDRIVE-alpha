import assert from 'node:assert/strict';
import test from 'node:test';
import { mergePackageJsonObjects } from './mce-package-json-merge.mjs';

test('merge combines non-overlapping script keys', () => {
  const merged = mergePackageJsonObjects(
    { scripts: { a: '1' } },
    { scripts: { a: '1', b: '2' } },
    { scripts: { a: '1', c: '3' } },
  );
  assert.equal(merged.scripts.a, '1');
  assert.equal(merged.scripts.b, '2');
  assert.equal(merged.scripts.c, '3');
});

test('merge fails on conflicting script key', () => {
  assert.throws(() =>
    mergePackageJsonObjects(
      { scripts: { test: 'jest' } },
      { scripts: { test: 'jest --foo' } },
      { scripts: { test: 'vitest' } },
    ),
  );
});

test('merge fails on delete vs modify script key', () => {
  assert.throws(() =>
    mergePackageJsonObjects(
      { scripts: { foo: 'a' } },
      { scripts: {} },
      { scripts: { foo: 'b' } },
    ),
  );
});

test('merge fails on conflicting top-level license field', () => {
  assert.throws(() =>
    mergePackageJsonObjects(
      { license: 'A' },
      { license: 'B' },
      { license: 'C' },
    ),
  );
});

test('unilateral script deletion wins when other side unchanged', () => {
  const merged = mergePackageJsonObjects(
    { scripts: { a: '1', drop: 'x' } },
    { scripts: { a: '1' } },
    { scripts: { a: '1', drop: 'x' } },
  );
  assert.equal(merged.scripts.a, '1');
  assert.equal(merged.scripts.drop, undefined);
});

test('does not silently restore key deleted on our side', () => {
  const merged = mergePackageJsonObjects(
    { scripts: { stale: 'run' } },
    { scripts: {} },
    { scripts: { stale: 'run' } },
  );
  assert.equal(merged.scripts.stale, undefined);
});