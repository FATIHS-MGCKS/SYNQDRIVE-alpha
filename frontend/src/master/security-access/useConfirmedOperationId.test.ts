// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { renderHook } from '../../test/renderHook';
import { useConfirmedOperationId } from './useConfirmedOperationId';

vi.mock('../../lib/mfa', () => {
  let n = 0;
  return {
    newIdempotencyKey: (prefix: string) => `${prefix}-${++n}`,
  };
});

describe('useConfirmedOperationId', () => {
  it('A — two consecutive arms yield distinct operation identities', () => {
    const { result } = renderHook(() => useConfirmedOperationId());
    let first = '';
    let second = '';
    act(() => {
      first = result.current.arm('mfa-reset');
    });
    act(() => {
      result.current.release();
    });
    act(() => {
      second = result.current.arm('mfa-reset');
    });
    expect(first).not.toBe(second);
  });

  it('E — peek returns same id until release', () => {
    const { result } = renderHook(() => useConfirmedOperationId());
    let id = '';
    act(() => {
      id = result.current.arm('sess-revoke-all');
    });
    expect(result.current.peek()).toBe(id);
    act(() => {
      result.current.release();
    });
    expect(result.current.peek()).toBeNull();
  });
});