import { Test } from '@nestjs/testing';
import { BusinessType, ProspectPriority, ProspectStatus } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import type { OrganizationDuplicateCheckResult } from '@modules/organizations/organizations-duplicate-check.types';
import {
  PROSPECT_CONVERSION_ORGANIZATIONS_PORT,
  type ProspectConversionOrganizationsPort,
} from './prospect-conversion-organizations.port';
import { ProspectConversionSagaService } from './prospect-conversion-saga.service';

describe('ProspectConversionSagaService', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';
  const prospectRow = {
    id: prospectId,
    companyName: 'Acme GmbH',
    businessType: BusinessType.RENTAL,
    status: ProspectStatus.QUALIFIED,
    priority: ProspectPriority.MEDIUM,
    website: 'https://acme.example',
    email: 'ops@acme.example',
    phone: '+491701234567',
    city: 'Berlin',
    country: 'DE',
    archivedAt: null,
    companyIdentity: null,
    locations: [],
  };

  let service: ProspectConversionSagaService;
  let orgPort: jest.Mocked<ProspectConversionOrganizationsPort>;

  const prospectConversionAttempt = {
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    findFirst: jest.fn(),
  };

  const txClient = {
    prospectConversionAttempt,
    organization: { update: jest.fn().mockResolvedValue({ id: 'new-org' }) },
    $executeRaw: jest.fn().mockResolvedValue(undefined),
  };

  const prisma = {
    prospect: { findFirst: jest.fn() },
    prospectConversionAttempt,
    $executeRaw: jest.fn().mockResolvedValue(undefined),
    $transaction: jest.fn(async (fn: (tx: typeof txClient) => Promise<unknown>) => fn(txClient)),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    orgPort = {
      duplicateCheck: jest.fn(),
      duplicateCheckInTransaction: jest.fn(),
      createWithAdmin: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        ProspectConversionSagaService,
        { provide: PrismaService, useValue: prisma },
        { provide: PROSPECT_CONVERSION_ORGANIZATIONS_PORT, useValue: orgPort },
      ],
    }).compile();
    service = moduleRef.get(ProspectConversionSagaService);

    prisma.prospect.findFirst.mockResolvedValue(prospectRow);
    prospectConversionAttempt.findUnique.mockResolvedValue(null);
    prospectConversionAttempt.create.mockImplementation(
      async (args: { data: Record<string, unknown> }) => ({
        ...args.data,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );
    prospectConversionAttempt.update.mockImplementation(
      async (args: { data: Record<string, unknown>; where: { id: string } }) => ({
        id: args.where.id,
        prospectId,
        idempotencyKey: 'key-1',
        ...args.data,
      }),
    );
  });

  const noMatchDuplicate: OrganizationDuplicateCheckResult = {
    outcome: 'NO_MATCH',
    checkId: 'dup-1',
    normalized: {
      legalNameNormalized: 'acme',
      domainNormalized: 'acme.example',
      phoneE164Normalized: '+491701234567',
      vatIdNormalized: null,
      taxIdNormalized: null,
      addressNormalized: null,
    },
    candidates: [],
  };

  it('runs duplicate-check via organizations port before routing', async () => {
    orgPort.duplicateCheck.mockResolvedValue(noMatchDuplicate);
    const result = await service.runSteps1Through4({
      prospectId,
      conversionIdempotencyKey: 'idem-1',
    });
    expect(orgPort.duplicateCheck).toHaveBeenCalledTimes(1);
    expect(result.routeDecision.route).toBe('CREATE_NEW');
    expect(orgPort.createWithAdmin).not.toHaveBeenCalled();
  });

  it('MATCH_UNIQUE resolution links without createWithAdmin', async () => {
    orgPort.duplicateCheck.mockResolvedValue({
      outcome: 'MATCH_UNIQUE',
      checkId: 'dup-2',
      normalized: noMatchDuplicate.normalized,
      candidates: [
        {
          organizationId: 'existing-org',
          companyName: 'Acme',
          legalCompanyName: null,
          status: 'ACTIVE',
          matchKinds: ['vat'],
          scoreBand: 'strong',
        },
      ],
    });

    const steps = await service.runSteps1Through4({
      prospectId,
      conversionIdempotencyKey: 'idem-link',
    });
    const resolved = await service.executeRoutedOrganizationResolution(
      { prospectId, conversionIdempotencyKey: 'idem-link' },
      steps,
    );
    expect(resolved).toEqual({
      kind: 'linked',
      organizationId: 'existing-org',
      attemptId: steps.attemptId,
    });
    expect(orgPort.createWithAdmin).not.toHaveBeenCalled();
  });

  it('NO_MATCH without admin handoff defers create (P7-006)', async () => {
    orgPort.duplicateCheck.mockResolvedValue(noMatchDuplicate);
    orgPort.duplicateCheckInTransaction.mockResolvedValue(noMatchDuplicate);

    const steps = await service.runSteps1Through4({
      prospectId,
      conversionIdempotencyKey: 'idem-defer',
    });
    const resolved = await service.executeRoutedOrganizationResolution(
      { prospectId, conversionIdempotencyKey: 'idem-defer' },
      steps,
    );

    expect(orgPort.createWithAdmin).not.toHaveBeenCalled();
    expect(resolved).toEqual({
      kind: 'deferred',
      attemptId: steps.attemptId,
      errorCode: 'PRS_CONVERSION_ADMIN_HANDOFF_DEFERRED_P7_006',
      reason: 'ADMIN_HANDOFF_DEFERRED_P7_006',
    });
  });

  it('NO_MATCH with explicit handoff uses createWithAdmin inside xact lock transaction', async () => {
    orgPort.duplicateCheck.mockResolvedValue(noMatchDuplicate);
    orgPort.duplicateCheckInTransaction.mockResolvedValue(noMatchDuplicate);
    orgPort.createWithAdmin.mockResolvedValue({ organization: { id: 'new-org' } });

    const steps = await service.runSteps1Through4({
      prospectId,
      conversionIdempotencyKey: 'idem-create',
    });
    const resolved = await service.executeRoutedOrganizationResolution(
      {
        prospectId,
        conversionIdempotencyKey: 'idem-create',
        organizationCreateHandoff: {
          adminData: {
            name: 'Harness Admin',
            email: 'harness-admin@prs-unit-test.invalid',
            password: 'test-password',
          },
        },
      },
      steps,
    );

    expect(orgPort.createWithAdmin).toHaveBeenCalledTimes(1);
    expect(orgPort.duplicateCheckInTransaction).toHaveBeenCalledTimes(1);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(txClient.$executeRaw).toHaveBeenCalled();
    expect(resolved).toEqual({
      kind: 'created',
      organizationId: 'new-org',
      attemptId: steps.attemptId,
    });
  });
});