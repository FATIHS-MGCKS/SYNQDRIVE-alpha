import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PlatformPermissionKey, UserPlatformRole } from '@prisma/client';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import { MASTER_PROSPECTS_PERMISSION_METADATA_KEY } from '@shared/decorators/require-master-prospects-permission.decorator';
import { MasterProspectsPermissionGuard } from './master-prospects-permission.guard';

describe('MasterProspectsPermissionGuard', () => {
  const reflector = {
    getAllAndOverride: jest.fn(),
  } as unknown as Reflector;

  const platformPermissions = {
    hasActiveGrant: jest.fn(),
  };

  let guard: MasterProspectsPermissionGuard;

  beforeEach(() => {
    jest.clearAllMocks();
    guard = new MasterProspectsPermissionGuard(reflector, platformPermissions as never);
  });

  function contextFor(user: Record<string, unknown>) {
    return {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as never;
  }

  it('denies when permission metadata is missing on a guarded route', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);
    await expect(guard.canActivate(contextFor({ id: 'u1' }))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('allows MASTER_ADMIN without DB grant lookup', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(
      PlatformPermissionKey.MASTER_PROSPECTS_READ,
    );
    await expect(
      guard.canActivate(
        contextFor({ id: 'u1', platformRole: UserPlatformRole.MASTER_ADMIN }),
      ),
    ).resolves.toBe(true);
    expect(platformPermissions.hasActiveGrant).not.toHaveBeenCalled();
  });

  it('allows delegate with DB grant and matching JWT claim', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(
      PlatformPermissionKey.MASTER_PROSPECTS_READ,
    );
    platformPermissions.hasActiveGrant.mockResolvedValue(true);
    await expect(
      guard.canActivate(
        contextFor({
          id: 'u2',
          platformRole: UserPlatformRole.USER,
          platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_READ],
        }),
      ),
    ).resolves.toBe(true);
    expect(platformPermissions.hasActiveGrant).toHaveBeenCalledWith(
      'u2',
      PlatformPermissionKey.MASTER_PROSPECTS_READ,
    );
  });

  it('denies delegate when JWT claim is stale', async () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(
      PlatformPermissionKey.MASTER_PROSPECTS_WRITE,
    );
    platformPermissions.hasActiveGrant.mockResolvedValue(true);
    await expect(
      guard.canActivate(
        contextFor({
          id: 'u2',
          platformRole: UserPlatformRole.USER,
          platformPermissions: [],
        }),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});