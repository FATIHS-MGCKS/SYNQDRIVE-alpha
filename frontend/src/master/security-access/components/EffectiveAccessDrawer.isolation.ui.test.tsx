// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { EffectiveAccessDrawer } from './EffectiveAccessDrawer';

const getMembershipRoleAccess = vi.fn();

vi.mock('../../../lib/api', () => ({
  api: {
    admin: {
      securityAccess: {
        getMembershipRoleAccess: (...args: unknown[]) => getMembershipRoleAccess(...args),
      },
    },
  },
}));

function membership(memId: string, org: string) {
  return {
    membershipId: memId,
    organizationId: `org-${memId}` as string,
    organizationName: org,
    status: 'ACTIVE' as const,
    roleLabel: 'Worker',
    organizationStatus: 'ACTIVE',
    organizationRoleId: null,
    role: 'WORKER',
  };
}

const roleAccessPayload = {
  targetUserId: 'user-a',
  membershipId: 'mem-a',
  organization: { id: 'org-a', name: 'Org A', status: 'ACTIVE' },
  globalIdentity: { id: 'user-a', status: 'ACTIVE', platformRole: 'USER' },
  membership: { id: 'mem-a', status: 'ACTIVE', membershipRole: 'WORKER' },
  organizationRole: { id: 'role-1', name: 'Worker', membershipRole: 'WORKER' },
  permissions: {
    effective: { bookings: { read: true } },
    authoritativeEffective: { bookings: { read: true } },
    usableAccess: true,
    membershipActive: true,
    privilegedCapabilities: [],
    deniedCapabilities: [],
  },
};

describe('EffectiveAccessDrawer stale-response isolation', () => {
  beforeEach(() => {
    getMembershipRoleAccess.mockReset();
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('does not apply user A delayed response after user B is selected', async () => {
    let resolveA: (v: unknown) => void = () => {};
    const pendingA = new Promise((res) => {
      resolveA = res;
    });
    getMembershipRoleAccess.mockImplementation((uid: string, memId: string) => {
      if (memId === 'mem-a') return pendingA;
      return Promise.resolve({
        ...roleAccessPayload,
        membershipId: memId,
        targetUserId: uid,
        globalIdentity: { id: uid, status: 'ACTIVE', platformRole: 'USER' },
        membership: { id: memId, status: 'ACTIVE', membershipRole: 'WORKER' },
        organization: { id: `org-${memId}`, name: `Org ${memId}`, status: 'ACTIVE' },
        permissions: {
          ...roleAccessPayload.permissions,
          authoritativeEffective: { damages: { read: true } },
          effective: { damages: { read: true } },
        },
      });
    });

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    function Harness({ userId, mem }: { userId: string; mem: ReturnType<typeof membership> | null }) {
      return createElement(EffectiveAccessDrawer, {
        userId,
        membership: mem,
        open: Boolean(mem),
        dataRevision: 0,
        onOpenChange: () => undefined,
      });
    }

    act(() => {
      root.render(
        createElement(LanguageProvider, null, createElement(Harness, { userId: 'user-a', mem: membership('mem-a', 'A') })),
      );
    });

    act(() => {
      root.render(
        createElement(
          LanguageProvider,
          null,
          createElement(Harness, { userId: 'user-b', mem: membership('mem-b', 'B') }),
        ),
      );
    });

    await vi.waitFor(() => {
      expect(getMembershipRoleAccess).toHaveBeenCalledWith('user-b', 'mem-b');
    });

    act(() => {
      resolveA(roleAccessPayload);
    });

    await new Promise((r) => setTimeout(r, 50));
    await vi.waitFor(() => {
      expect(document.body.textContent).toContain('damages.read');
    });
    expect(document.body.textContent).not.toContain('bookings.read');
    act(() => root.unmount());
  });

  it('rejects role access response for wrong organization id', async () => {
    getMembershipRoleAccess.mockResolvedValue({
      ...roleAccessPayload,
      organization: { id: 'org-wrong', name: 'Wrong', status: 'ACTIVE' },
    });
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);
    await act(async () => {
      root.render(
        createElement(LanguageProvider, null,
          createElement(EffectiveAccessDrawer, {
            userId: 'user-a',
            membership: membership('mem-a', 'A'),
            open: true,
            dataRevision: 0,
            onOpenChange: () => undefined,
          }),
        ),
      );
    });
    await vi.waitFor(() => {
      expect(document.body.textContent).toContain('ORGANIZATION_MISMATCH');
    });
    expect(document.querySelector('[data-testid="effective-access-panel"]')).toBeNull();
    root.unmount();
  });
});