import * as request from 'supertest';
import { installMfaEnforcedEnvForSuite, createMasterAdminMfaHttpHarness, closeMasterAdminMfaHttpHarness } from '@shared/auth/testing/master-admin-mfa-http.integration.harness';
import { SecurityGovernanceController } from './security-governance.controller';
import { SecurityGovernanceService } from './security-governance.service';
import { SecurityGovernanceSessionAuditService } from './security-governance-session-audit.service';
import { SecurityGovernancePlatformPermissionAuditService } from './security-governance-platform-permission-audit.service';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { RefreshTokenService } from '@modules/auth/refresh-token.service';
import { IamMfaService } from '@modules/iam-mfa/iam-mfa.service';
import { MasterGlobalIdentityService } from '@modules/users/master-global-identity.service';
import { MasterSecurityMembershipService } from './master-security-membership.service';
import { securityGovernanceControllerHttpStubs } from './testing/security-governance-controller-http.providers';
import { MembershipRole } from '@prisma/client';

describe('SecurityGovernance membership mutations — HTTP guard security', () => {
  const membershipOps = {
    assignMembership: jest.fn().mockResolvedValue({
      membershipId: 'm1',
      organizationId: 'o1',
      status: 'ACTIVE',
      idempotentReplay: false,
      securityOperationId: 'op1',
    }),
    inviteMembership: jest.fn(),
    suspendMembership: jest.fn(),
    reactivateMembership: jest.fn(),
    removeMembership: jest.fn(),
  };

  const sharedProviders = [
    { provide: MasterGlobalIdentityService, useValue: {} },
    { provide: SecurityGovernanceService, useValue: {} },
    { provide: SecurityGovernanceSessionAuditService, useValue: {} },
    { provide: SecurityGovernancePlatformPermissionAuditService, useValue: {} },
    { provide: PlatformPermissionService, useValue: {} },
    { provide: RefreshTokenService, useValue: {} },
    { provide: IamMfaService, useValue: {} },
    { provide: MasterSecurityMembershipService, useValue: membershipOps },
    ...securityGovernanceControllerHttpStubs,
  ];

  installMfaEnforcedEnvForSuite();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('M16 — unauthenticated assign denied', async () => {
    const harness = await createMasterAdminMfaHttpHarness({
      controller: SecurityGovernanceController,
      providers: sharedProviders,
    });
    try {
      await request(harness.app.getHttpServer())
        .post('/admin/security/users/u1/memberships/assign')
        .send({
          idempotencyKey: 'key-12345678',
          organizationId: '00000000-0000-4000-8000-000000000001',
          membershipRole: MembershipRole.WORKER,
        })
        .expect(403);
      expect(membershipOps.assignMembership).not.toHaveBeenCalled();
    } finally {
      await closeMasterAdminMfaHttpHarness(harness);
    }
  });
});