import { MembershipRole, MembershipStatus, UserStatus } from '@prisma/client';
import { countEffectiveOrgAdmins } from './org-admin-protection.util';

describe('org-admin-protection effective admin count', () => {
  it('M23 — globally suspended users are excluded from effective admin count', async () => {
    const orgId = 'org-1';
    const prisma = {
      organizationMembership: {
        findMany: jest.fn().mockResolvedValue([
          {
            role: MembershipRole.ORG_ADMIN,
            status: MembershipStatus.ACTIVE,
            permissions: null,
          },
        ]),
      },
    };

    prisma.organizationMembership.findMany.mockImplementation(async ({ where }: { where: unknown }) => {
      const w = where as {
        user?: { status?: UserStatus };
      };
      expect(w.user?.status).toBe(UserStatus.ACTIVE);
      return [
        {
          role: MembershipRole.ORG_ADMIN,
          permissions: null,
        },
      ];
    });

    const count = await countEffectiveOrgAdmins(prisma as never, orgId);
    expect(count).toBe(1);
  });
});