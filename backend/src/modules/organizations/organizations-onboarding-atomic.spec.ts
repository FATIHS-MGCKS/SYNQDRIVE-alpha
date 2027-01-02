import { BadRequestException, ConflictException } from '@nestjs/common';
import { MembershipStatus, OrganizationStatus } from '@prisma/client';
import { OrganizationsService } from './organizations.service';
import { DEFAULT_ORGANIZATION_ROLE_TEMPLATES } from '@modules/users/defaults/organization-role.defaults';

describe('OrganizationsService — atomic MA onboarding', () => {
  const orgId = 'org-new';
  const adminId = 'user-admin-1';
  const email = 'admin@new-org.test';

  let prisma: {
    organization: { create: jest.Mock; findUnique: jest.Mock };
    organizationRole: { count: jest.Mock };
    user: { findUnique: jest.Mock; create: jest.Mock };
    organizationMembership: { create: jest.Mock; findFirst: jest.Mock };
    $transaction: jest.Mock;
  };
  let roleService: {
    ensureDefaultRoles: jest.Mock;
    assertOrganizationSystemRolesProvisioned: jest.Mock;
  };
  let audit: { record: jest.Mock };
  let service: OrganizationsService;

  beforeEach(() => {
    const tx = {
      $executeRaw: jest.fn(),
      organization: { create: jest.fn() },
      user: { findUnique: jest.fn(), create: jest.fn() },
      organizationMembership: { create: jest.fn(), findFirst: jest.fn() },
    };

    prisma = {
      organization: { create: jest.fn(), findUnique: jest.fn() },
      organizationRole: { count: jest.fn() },
      user: { findUnique: jest.fn(), create: jest.fn() },
      organizationMembership: { create: jest.fn(), findFirst: jest.fn() },
      $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
    };

    tx.organization.create.mockResolvedValue({
      id: orgId,
      companyName: 'Test',
      status: OrganizationStatus.PENDING,
    });
    tx.user.findUnique.mockResolvedValue(null);
    tx.user.create.mockResolvedValue({
      id: adminId,
      email,
      name: 'Admin',
    });
    tx.organizationMembership.create.mockResolvedValue({ id: 'mem-1' });

    prisma.organization.create.mockResolvedValue({
      id: orgId,
      companyName: 'Org only',
      status: OrganizationStatus.PENDING,
    });
    roleService = {
      ensureDefaultRoles: jest.fn().mockResolvedValue(undefined),
      assertOrganizationSystemRolesProvisioned: jest.fn().mockResolvedValue(undefined),
    };
    audit = { record: jest.fn() };

    service = new OrganizationsService(
      prisma as never,
      audit as never,
      roleService as never,
      { aggregateDerivedFleetStatusCounts: jest.fn() } as never,
      { get: () => null } as never,
    );
  });

  it('org-only create awaits default roles before returning', async () => {
    const org = await service.create(
      { companyName: 'Solo Org' } as never,
      { actorUserId: 'ma-1' },
    );
    expect(org.id).toBe(orgId);
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(roleService.ensureDefaultRoles).toHaveBeenCalledWith(orgId, undefined, expect.anything());
    expect(roleService.assertOrganizationSystemRolesProvisioned).toHaveBeenCalledWith(
      orgId,
      expect.anything(),
    );
    expect(audit.record).toHaveBeenCalled();
  });

  it('create with initialAdmin uses single transaction path', async () => {
    const result = await service.create(
      {
        companyName: 'With Admin',
        initialAdmin: { name: 'A', email, password: 'Str0ng!Passw0rd' },
      } as never,
      { actorUserId: 'ma-1' },
    );
    expect(prisma.$transaction).toHaveBeenCalled();
    expect((result as { initialAdmin?: { id: string; email: string } }).initialAdmin).toEqual(
      expect.objectContaining({ id: adminId, email }),
    );
    expect(roleService.ensureDefaultRoles).toHaveBeenCalledWith(orgId, adminId, expect.anything());
    expect(roleService.assertOrganizationSystemRolesProvisioned).toHaveBeenCalledWith(
      orgId,
      expect.anything(),
    );
  });

  it('createWithAdmin persists legal identity fields when provided in orgData', async () => {
    const tx = {
      $executeRaw: jest.fn(),
      organization: { create: jest.fn().mockResolvedValue({ id: orgId, companyName: 'Id Co' }) },
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: adminId, email, name: 'Admin' }),
      },
      organizationMembership: { create: jest.fn().mockResolvedValue({ id: 'mem-1' }) },
    };
    prisma.$transaction.mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx));

    await service.createWithAdmin(
      {
        companyName: 'Id Co',
        email: 'ops@id-co.test',
        legalCompanyName: 'Id Co Legal GmbH',
        vatId: 'DE999888777',
        zip: '10115',
      },
      { name: 'A', email, password: 'Str0ng!Passw0rd' },
    );

    expect(tx.organization.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        legalCompanyName: 'Id Co Legal GmbH',
        vatId: 'DE999888777',
        zip: '10115',
      }),
    });
  });

  it('defers success audit when participating in a caller transaction', async () => {
    const tx = {
      $executeRaw: jest.fn(),
      organization: { create: jest.fn().mockResolvedValue({ id: orgId, companyName: 'Deferred Audit' }) },
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: adminId, email, name: 'Admin' }),
      },
      organizationMembership: { create: jest.fn().mockResolvedValue({ id: 'mem-1' }) },
    };

    const result = await service.createWithAdmin(
      { companyName: 'Deferred Audit' },
      { name: 'A', email, password: 'Str0ng!Passw0rd' },
      { actorUserId: 'ma-defer' },
      tx as never,
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
    expect(result.emitSuccessAuditAfterCommit).toEqual(expect.any(Function));
    result.emitSuccessAuditAfterCommit?.();
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: 'ma-defer',
        entityId: orgId,
      }),
    );
  });

  it('rejects duplicate admin email inside createWithAdmin transaction', async () => {
    const tx = {
      $executeRaw: jest.fn(),
      organization: { create: jest.fn() },
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'existing' }),
        create: jest.fn(),
      },
      organizationMembership: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx));

    await expect(
      service.createWithAdmin(
        { companyName: 'Dup' },
        { name: 'A', email, password: 'Str0ng!Passw0rd' },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.organization.create).not.toHaveBeenCalled();
  });

  it('fails closed when default roles are incomplete', async () => {
    roleService.assertOrganizationSystemRolesProvisioned.mockRejectedValue(
      new BadRequestException({
        code: 'ORGANIZATION_ONBOARDING_INCOMPLETE',
        message: 'Default organization roles were not provisioned completely',
      }),
    );
    await expect(
      service.create({ companyName: 'Incomplete roles' } as never),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ORGANIZATION_ONBOARDING_INCOMPLETE' }),
    });
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('createOrgAdmin uses transaction and rejects duplicate email', async () => {
    prisma.organization.findUnique.mockResolvedValue({ id: orgId });
    const tx = {
      $executeRaw: jest.fn(),
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'exists' }),
        create: jest.fn(),
      },
      organizationMembership: { findFirst: jest.fn(), create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx));

    await expect(
      service.createOrgAdmin(orgId, {
        name: 'A',
        email,
        password: 'Str0ng!Passw0rd',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});