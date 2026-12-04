import { describe, expect, it } from 'vitest';
import { createPrivilegedDialogAdmission } from './master-security-dialog-admission';

describe('master-security-dialog-admission (O08)', () => {
  it('rejects continuation when dialog generation changes after reopen', () => {
    const origin = { userId: 'u1', drawerGeneration: 2, dialogGeneration: 1 };
    let dialogGen = 1;
    const admit = createPrivilegedDialogAdmission({
      origin,
      isDialogOpen: true,
      getCurrentUserId: () => 'u1',
      getCurrentDrawerGeneration: () => 2,
      getCurrentDialogGeneration: () => dialogGen,
    });
    expect(admit()).toBe(true);
    dialogGen = 2;
    expect(admit()).toBe(false);
  });

  it('rejects when scope key (membership) changes', () => {
    const origin = { userId: 'u1', drawerGeneration: 1, dialogGeneration: 1, scopeKey: 'mem-a' };
    let scope = 'mem-a';
    const admit = createPrivilegedDialogAdmission({
      origin,
      isDialogOpen: true,
      getCurrentUserId: () => 'u1',
      getCurrentDrawerGeneration: () => 1,
      getCurrentDialogGeneration: () => 1,
      getCurrentScopeKey: () => scope,
    });
    expect(admit()).toBe(true);
    scope = 'mem-b';
    expect(admit()).toBe(false);
  });
});