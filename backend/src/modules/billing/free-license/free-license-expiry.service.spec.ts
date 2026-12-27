import { BillingFreeLicenseGrantStatus } from '@prisma/client';
import { FreeLicenseExpiryService } from './free-license-expiry.service';

describe('FreeLicenseExpiryService (OPD-02)', () => {
  const orgId = 'faa710c9-6d91-4079-a7d5-91fdccdec14a';
  const grantId = 'grant-expire-1';

  let prisma: {
    billingFreeLicenseGrant: {
      findMany: jest.Mock;
    };
  };
  let persistence: { expireGrantWithAudit: jest.Mock };
  let service: FreeLicenseExpiryService;

  beforeEach(() => {
    prisma = {
      billingFreeLicenseGrant: {
        findMany: jest.fn(),
      },
    };
    persistence = { expireGrantWithAudit: jest.fn().mockResolvedValue(true) };
    service = new FreeLicenseExpiryService(prisma as any, persistence as any);
    process.env.OPD02_FREE_LICENSE_GOVERNANCE = '1';
  });

  afterEach(() => {
    delete process.env.OPD02_FREE_LICENSE_GOVERNANCE;
  });

  it('expires elapsed ACTIVE grants and writes EXPIRE audit via persistence', async () => {
    const asOf = new Date('2026-06-01T00:00:00.000Z');
    prisma.billingFreeLicenseGrant.findMany
      .mockResolvedValueOnce([{ id: grantId, organizationId: orgId }])
      .mockResolvedValueOnce([]);

    const count = await service.expireDueGrants({ organizationId: orgId, asOf });
    expect(count).toBe(1);
    expect(persistence.expireGrantWithAudit).toHaveBeenCalledWith({
      grantId,
      organizationId: orgId,
      expiredAt: asOf,
    });
  });

  it('lists active product keys after expiry evaluation', async () => {
    const asOf = new Date('2026-06-01T00:00:00.000Z');
    prisma.billingFreeLicenseGrant.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { productKeysJson: ['rental', 'fleet'] },
      ]);

    const keys = await service.listActiveProductKeysForOrganization(orgId, asOf);
    expect(keys).toEqual(['rental', 'fleet']);
    expect(prisma.billingFreeLicenseGrant.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: orgId,
          status: BillingFreeLicenseGrantStatus.ACTIVE,
        }),
      }),
    );
  });
});