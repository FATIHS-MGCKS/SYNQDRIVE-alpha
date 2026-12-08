import { HttpStatus } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ROLES_KEY } from '@shared/decorators/roles.decorator';
import { BillingController } from './billing.controller';
import { SaveDraftPriceVersionDto } from './dto/billing.dto';

describe('P2 pricebook HTTP contract', () => {
  const pricebookService = {
    patchDraftVersion: jest.fn(),
    replaceDraftTiers: jest.fn(),
    saveDraftVersion: jest.fn(),
    duplicatePublishedAsDraft: jest.fn(),
  };
  const controller = {
    pricebookService,
  } as unknown as BillingController;

  beforeEach(() => jest.clearAllMocks());

  it('returns 428 DRAFT_REVISION_REQUIRED when legacy PATCH omits lockVersion', async () => {
    await expect(
      BillingController.prototype.patchPriceVersion.call(
        controller,
        'version-1',
        { versionLabel: 'changed' },
        { user: { id: 'master' } },
      ),
    ).rejects.toMatchObject({
      status: HttpStatus.PRECONDITION_REQUIRED,
      response: expect.objectContaining({ code: 'DRAFT_REVISION_REQUIRED' }),
    });
    expect(pricebookService.patchDraftVersion).not.toHaveBeenCalled();
  });

  it('returns 428 DRAFT_REVISION_REQUIRED when legacy tier PUT omits lockVersion', async () => {
    await expect(
      BillingController.prototype.replaceDraftTiers.call(
        controller,
        'version-1',
        { tiers: [{ minVehicles: 1, unitPriceCents: 100 }] },
        { user: { id: 'master' } },
      ),
    ).rejects.toMatchObject({
      status: HttpStatus.PRECONDITION_REQUIRED,
      response: expect.objectContaining({ code: 'DRAFT_REVISION_REQUIRED' }),
    });
    expect(pricebookService.replaceDraftTiers).not.toHaveBeenCalled();
  });

  it('returns 428 DRAFT_REVISION_REQUIRED when composite SaveDraft omits lockVersion', async () => {
    await expect(
      BillingController.prototype.saveDraftPriceVersion.call(
        controller,
        'version-1',
        {
          versionLabel: 'v1',
          effectiveFrom: null,
          tierMode: 'VOLUME',
          tiers: [{ minVehicles: 1, unitPriceCents: 100 }],
        },
        { user: { id: 'master' } },
      ),
    ).rejects.toMatchObject({
      status: HttpStatus.PRECONDITION_REQUIRED,
      response: expect.objectContaining({ code: 'DRAFT_REVISION_REQUIRED' }),
    });
    expect(pricebookService.saveDraftVersion).not.toHaveBeenCalled();
  });

  it('passes explicit null effectiveFrom and the complete editor payload in one call', async () => {
    pricebookService.saveDraftVersion.mockResolvedValue({
      id: 'version-1',
      lockVersion: 4,
    });
    await BillingController.prototype.saveDraftPriceVersion.call(
      controller,
      'version-1',
      {
        lockVersion: 3,
        versionLabel: 'v4',
        effectiveFrom: null,
        tierMode: 'VOLUME',
        tiers: [{ minVehicles: 1, unitPriceCents: 100 }],
      },
      { user: { id: 'master' } },
    );
    expect(pricebookService.saveDraftVersion).toHaveBeenCalledWith(
      'version-1',
      expect.objectContaining({
        lockVersion: 3,
        effectiveFrom: null,
        tiers: [{ minVehicles: 1, unitPriceCents: 100 }],
      }),
      'master',
    );
  });

  it('requires effectiveFrom to be explicitly present while accepting null', async () => {
    const base = {
      lockVersion: 0,
      versionLabel: 'v1',
      tierMode: 'VOLUME',
      tiers: [{ minVehicles: 1, unitPriceCents: 100 }],
    };
    const missingErrors = await validate(plainToInstance(SaveDraftPriceVersionDto, base));
    expect(missingErrors.some((error) => error.property === 'effectiveFrom')).toBe(true);

    const nullErrors = await validate(
      plainToInstance(SaveDraftPriceVersionDto, {
        ...base,
        effectiveFrom: null,
      }),
    );
    expect(nullErrors).toHaveLength(0);
  });

  it.each([
    'saveDraftPriceVersion',
    'duplicatePriceVersion',
    'patchPriceVersion',
    'replaceDraftTiers',
    'publishPriceVersion',
    'archivePriceVersion',
  ] as const)('%s remains MASTER_ADMIN-only', (method) => {
    expect(Reflect.getMetadata(ROLES_KEY, BillingController.prototype[method])).toEqual([
      'MASTER_ADMIN',
    ]);
  });
});
