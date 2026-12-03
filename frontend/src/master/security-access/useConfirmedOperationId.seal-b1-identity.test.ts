// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { renderHook } from '../../test/renderHook';
import { useConfirmedOperationId } from './useConfirmedOperationId';

vi.mock('../../lib/mfa', () => {
  let n = 0;
  return { newIdempotencyKey: (prefix: string) => `${prefix}-${++n}` };
});

describe('useConfirmedOperationId SEAL-B1 identity (I01–I02)', () => {
  it('I01: rerender without new arm keeps stable identity and stable API object', () => {
    const { result, rerender } = renderHook(() => useConfirmedOperationId());
    const apiFirst = result.current;
    let id = '';
    act(() => {
      id = result.current.arm('mfa-reset');
    });
    rerender();
    expect(result.current).toBe(apiFirst);
    expect(result.current.peek()).toBe(id);
    act(() => {
      expect(result.current.arm('mfa-reset')).toBe(id);
    });
  });

  it('I02: repeated requireArmed without release keeps same id', () => {
    const { result } = renderHook(() => useConfirmedOperationId());
    let a = '';
    let b = '';
    act(() => {
      a = result.current.requireArmed('user-delete');
      b = result.current.requireArmed('user-delete');
    });
    expect(a).toBe(b);
  });
});