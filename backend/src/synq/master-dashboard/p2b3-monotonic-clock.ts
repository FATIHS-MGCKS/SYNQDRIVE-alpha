/**
 * Monotonic clock for nested dashboard deadlines (P2B.3 FIX02).
 * Wall clock (Date.now) must not drive budget math.
 */
let testOffsetMs = 0;
let testFrozenAtMs: number | null = null;

function nativeMonotonicMs(): number {
  if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
    return performance.now();
  }
  const hr = process.hrtime.bigint();
  return Number(hr / 1_000_000n);
}

export function monotonicNowMs(): number {
  if (testFrozenAtMs !== null) return testFrozenAtMs;
  return nativeMonotonicMs() + testOffsetMs;
}

export function __freezeMonotonicClockForTests(atMs: number): void {
  testFrozenAtMs = atMs;
}

export function __advanceMonotonicClockForTests(deltaMs: number): void {
  if (testFrozenAtMs !== null) {
    testFrozenAtMs += deltaMs;
    return;
  }
  testOffsetMs += deltaMs;
}

export function __resetMonotonicClockForTests(): void {
  testOffsetMs = 0;
  testFrozenAtMs = null;
}