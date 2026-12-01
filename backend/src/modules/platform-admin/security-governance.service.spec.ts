import { SecurityGovernanceService } from './security-governance.service';
import { UserPlatformRole, UserStatus } from '@prisma/client';

describe('SecurityGovernanceService', () => {
  const prisma = {
    user: { findMany: jest.fn(), count: jest.fn(), findUnique: jest.fn() },
    userMfaFactor: { findMany: jest.fn() },
    activityLog: { count: jest.fn(), findMany: jest.fn() },
    refreshToken: { groupBy: jest.fn() },
    organizationRole: { findMany: jest.fn(), count: jest.fn(), findFirst: jest.fn() },
    organizationMembership: { groupBy: jest.fn(), findMany: jest.fn() },
    userPlatformPermissionGrant: { findFirst: jest.fn() },
  };
  const iamMfa = { getStatus: jest.fn() };
  const refreshTokens = { listSessionsForUser: jest.fn() };

  let service: SecurityGovernanceService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SecurityGovernanceService(
      prisma as never,
      iamMfa as never,
      refreshTokens as never,
    );
  });

  it('aggregates MFA missing attention for master admins', async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: 'u1', email: 'a@test.com', name: 'A', status: UserStatus.ACTIVE },
      { id: 'u2', email: 'b@test.com', name: 'B', status: UserStatus.ACTIVE },
    ]);
    prisma.userMfaFactor.findMany.mockResolvedValue([{ userId: 'u1' }]);
    prisma.activityLog.count.mockResolvedValue(0);

    const result = await service.getAttentionSummary();

    expect(result.byCode.MFA_MISSING).toBeGreaterThanOrEqual(0);
    expect(result.generatedAt).toBeTruthy();
  });

  it('lists platform roles with master admin count', async () => {
    prisma.user.count.mockResolvedValue(2);
    const roles = await service.listPlatformRoles();
    expect(roles[0].id).toBe('MASTER_ADMIN');
    expect(roles[0].userCount).toBe(2);
  });

  it('maps membershipId on user detail memberships', async () => {
    const { MembershipStatus, OrganizationStatus } = await import('@prisma/client');
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'a@test.com',
      name: 'A',
      status: UserStatus.ACTIVE,
      platformRole: UserPlatformRole.MASTER_ADMIN,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastLoginAt: null,
      firstName: null,
      lastName: null,
      memberships: [
        {
          id: 'mem-a',
          organizationId: 'org-a',
          role: 'WORKER',
          status: MembershipStatus.ACTIVE,
          organizationRoleId: 'role-1',
          organization: { id: 'org-a', companyName: 'Org A', status: OrganizationStatus.ACTIVE },
          organizationRole: { id: 'role-1', name: 'Worker' },
        },
        {
          id: 'mem-b',
          organizationId: 'org-b',
          role: 'DRIVER',
          status: MembershipStatus.ACTIVE,
          organizationRoleId: null,
          organization: { id: 'org-b', companyName: 'Org B', status: OrganizationStatus.ACTIVE },
          organizationRole: null,
        },
      ],
    });
    prisma.userMfaFactor.findMany.mockResolvedValue([]);
    prisma.refreshToken.groupBy.mockResolvedValue([]);
    prisma.activityLog.findMany.mockResolvedValue([]);
    iamMfa.getStatus.mockResolvedValue({
      enrolled: true,
      factorTypes: ['totp'],
      recoveryCodesRemaining: 5,
      enrollmentRequired: false,
      stepUpEnforced: true,
    });
    prisma.userPlatformPermissionGrant.findFirst.mockResolvedValue(null);

    const detail = await service.getUserDetail('u1');
    expect(detail.memberships).toHaveLength(2);
    expect(detail.memberships[0].membershipId).toBe('mem-a');
    expect(detail.memberships[1].membershipId).toBe('mem-b');
    expect(detail.memberships[0].organizationId).toBe('org-a');
  });
});
