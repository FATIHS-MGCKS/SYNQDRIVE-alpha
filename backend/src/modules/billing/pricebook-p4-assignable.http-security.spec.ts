import { ConflictException } from '@nestjs/common';
import { MasterSubscriptionController } from './master-subscription.controller';
import { SubscriptionLifecycleErrorCode } from './domain/subscription-lifecycle';

describe('P4 assignable price version — HTTP assignment API', () => {
  const subscriptionAdmin = {
    selectPriceVersion: jest.fn(),
  };
  const subscriptionOverview = { getOverview: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('PATCH price-version surfaces PRICE_VERSION_NOT_ASSIGNABLE from assignment command', async () => {
    subscriptionAdmin.selectPriceVersion.mockRejectedValue(
      new ConflictException({
        code: SubscriptionLifecycleErrorCode.PRICE_VERSION_NOT_ASSIGNABLE,
        message: SubscriptionLifecycleErrorCode.PRICE_VERSION_NOT_ASSIGNABLE,
      }),
    );

    const controller = new MasterSubscriptionController(
      subscriptionAdmin as never,
      subscriptionOverview as never,
      { getCommercialReadState: jest.fn() } as never,
      {} as never,
    );

    await expect(
      controller.selectPriceVersion(
        'org-1',
        { priceVersionId: 'draft-version', lockVersion: 0 },
        'idem-rc14',
        { user: { id: 'master-1' } },
      ),
    ).rejects.toMatchObject({
      response: { code: SubscriptionLifecycleErrorCode.PRICE_VERSION_NOT_ASSIGNABLE },
    });

    expect(subscriptionAdmin.selectPriceVersion).toHaveBeenCalledWith(
      'org-1',
      expect.objectContaining({
        actorUserId: 'master-1',
        idempotencyKey: 'idem-rc14',
        lockVersion: 0,
      }),
      'draft-version',
      undefined,
    );
  });
});