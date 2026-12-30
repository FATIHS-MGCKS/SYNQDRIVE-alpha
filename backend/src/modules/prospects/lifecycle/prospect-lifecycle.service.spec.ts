import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ProspectStatus } from '@prisma/client';
import { ProspectLifecycleService } from './prospect-lifecycle.service';
import { prospectLeadScoreServiceTestingStub } from '../lead-score/prospect-lead-score.service.testing.stub';

describe('ProspectLifecycleService', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';

  function createService(overrides?: {
    prospect?: { id: string; status: ProspectStatus; convertedOrgId: string | null };
    lastHold?: { fromStatus: ProspectStatus | null } | null;
  }) {
    const prospect = overrides?.prospect ?? {
      id: prospectId,
      status: ProspectStatus.NEW,
      convertedOrgId: null,
    };

    const updatedRow = {
      ...prospect,
      status: ProspectStatus.CONTACTED,
      companyIdentity: null,
      locations: [],
      contacts: [],
      digitalPresence: null,
      fleetProfile: null,
      currentAdmittedSnapshot: null,
    };

    const tx = {
      prospectLifecycleTransition: { create: jest.fn().mockResolvedValue({}) },
      prospect: {
        update: jest.fn().mockResolvedValue(updatedRow),
      },
    };

    const prisma = {
      prospect: {
        findFirst: jest.fn().mockResolvedValue(prospect),
      },
      prospectLifecycleTransition: {
        findFirst: jest.fn().mockResolvedValue(overrides?.lastHold ?? null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest
        .fn()
        .mockImplementation(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
    };

    const service = new ProspectLifecycleService(
      prisma as never,
      prospectLeadScoreServiceTestingStub() as never,
    );

    return { service, prisma, tx };
  }

  it('applies a valid transition and records history', async () => {
    const { service } = createService();
    const detail = await service.transitionAdmin(prospectId, {
      toStatus: ProspectStatus.CONTACTED,
      actorUserId: 'actor-1',
    });
    expect(detail.status).toBe(ProspectStatus.CONTACTED);
  });

  it('rejects invalid transitions with INVALID_LIFECYCLE_TRANSITION', async () => {
    const { service } = createService({
      prospect: { id: prospectId, status: ProspectStatus.CONVERTED, convertedOrgId: 'org-1' },
    });
    await expect(
      service.transitionAdmin(prospectId, { toStatus: ProspectStatus.NEW }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('requires write grant for non-linear override', async () => {
    const { service } = createService();
    await expect(
      service.transitionAdmin(prospectId, {
        toStatus: ProspectStatus.INTERESTED,
        nonLinearOverride: true,
        actorPlatformPermissions: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});