// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import {
  createPrivilegedDialogAdmission,
  type PrivilegedDialogOrigin,
} from './master-security-dialog-admission';

describe('O01–O09 dialog-origin admission (unit)', () => {
  const base: PrivilegedDialogOrigin = {
    userId: 'u1',
    drawerGeneration: 2,
    dialogGeneration: 3,
    scopeKey: 'mem-a',
  };

  function mk(gen: number, open: boolean, user = 'u1', drawer = 2, scope = 'mem-a') {
    return createPrivilegedDialogAdmission({
      origin: base,
      isDialogOpen: open,
      getCurrentUserId: () => user,
      getCurrentDrawerGeneration: () => drawer,
      getCurrentDialogGeneration: () => gen,
      getCurrentScopeKey: () => scope,
    });
  }

  it('O01: close invalidates continuation (isDialogOpen false)', () => {
    expect(mk(3, true)()).toBe(true);
    expect(mk(3, false)()).toBe(false);
  });

  it('O03: membership target switch invalidates scope', () => {
    expect(mk(3, true, 'u1', 2, 'mem-b')()).toBe(false);
  });

  it('O06: user switch invalidates admission', () => {
    expect(mk(3, true, 'u2', 2, 'mem-a')()).toBe(false);
  });

  it('O08: reopen bumps generation so stale origin rejected', () => {
    expect(mk(3, true)()).toBe(true);
    expect(mk(4, true)()).toBe(false);
  });

  it('O02/O05: loading-style rerender keeps admission when authoritative state unchanged', () => {
    const admit = mk(3, true);
    expect(admit()).toBe(true);
    expect(admit()).toBe(true);
    expect(mk(3, true, 'u1', 2, 'mem-a')()).toBe(true);
  });

  it('O04: drawer generation drift invalidates admission', () => {
    expect(mk(3, true, 'u1', 99, 'mem-a')()).toBe(false);
  });

  it('O07: null origin rejects admission', () => {
    const admit = createPrivilegedDialogAdmission({
      origin: null,
      isDialogOpen: true,
      getCurrentUserId: () => 'u1',
      getCurrentDrawerGeneration: () => 2,
      getCurrentDialogGeneration: () => 3,
      getCurrentScopeKey: () => 'mem-a',
    });
    expect(admit()).toBe(false);
  });

  it('O09: stale dialog generation rejects even if drawer/user match', () => {
    expect(mk(2, true)()).toBe(false);
  });
});