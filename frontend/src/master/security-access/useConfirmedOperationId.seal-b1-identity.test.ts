// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { renderHook } from '../../test/renderHook';
import { useConfirmedOperationId } from './useConfirmedOperationId';

vi.mock('../../lib/mfa', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/mfa')>();
  let n = 0;
  return {
    ...actual,
    newIdempotencyKey: (prefix: string) => `${prefix}-${++n}`,
  };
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

  it('I07: after release, a new arm yields a fresh operation id', () => {
    const { result } = renderHook(() => useConfirmedOperationId());
    let first = '';
    let second = '';
    act(() => {
      first = result.current.arm('mfa-reset');
      result.current.release();
      second = result.current.arm('mfa-reset');
    });
    expect(first).not.toBe(second);
  });

  it('I08: requireArmed does not rotate id while operation remains armed', () => {
    const { result } = renderHook(() => useConfirmedOperationId());
    let id = '';
    act(() => {
      id = result.current.arm('membership-role');
      expect(result.current.requireArmed('membership-role')).toBe(id);
      expect(result.current.requireArmed('membership-role')).toBe(id);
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