import { MasterSubscriptionController } from './master-subscription.controller';
import {
  isCpaAssignPathUnifiedEnabled,
  ProductsService,
} from '@modules/products/products.service';

jest.mock('@modules/products/products.service', () => {
  const actual = jest.requireActual('@modules/products/products.service');
  return {
    ...actual,
    isCpaAssignPathUnifiedEnabled: jest.fn(),
    ProductsService: {
      ...actual.ProductsService,
      createForMasterAssignConvergence: jest.fn(),
    },
  };
});

describe('MasterSubscriptionController — CPA assign convergence', () => {
  const subscriptionAdmin = {
    assignRental: jest.fn(),
    assignFleet: jest.fn(),
  };
  const subscriptionOverview = { getOverview: jest.fn() };
  const prisma = {};
  const syncFn = jest.fn().mockResolvedValue(undefined);

  let controller: MasterSubscriptionController;

  beforeEach(() => {
    jest.clearAllMocks();
    (isCpaAssignPathUnifiedEnabled as jest.Mock).mockReturnValue(false);
    (ProductsService.createForMasterAssignConvergence as jest.Mock).mockReturnValue({
      synchronizeOrganizationProductFromMasterBillingPlan: syncFn,
    });
    controller = new MasterSubscriptionController(
      subscriptionAdmin as never,
      subscriptionOverview as never,
      { getCommercialReadState: jest.fn() } as never,
      prisma as never,
    );
  });

  it('does not call catalog assign when CPA_ASSIGN_PATH_UNIFIED is off', async () => {
    subscriptionAdmin.assignRental.mockResolvedValue({ ok: true });
    await controller.assignRental(
      'org-1',
      { priceBookId: 'pb-1', lockVersion: 1 },
      'idem-1',
      { user: { id: 'ma-1' } },
    );
    expect(syncFn).not.toHaveBeenCalled();
  });

  it('converges catalog assign after assign-rental when unified flag on', async () => {
    (isCpaAssignPathUnifiedEnabled as jest.Mock).mockReturnValue(true);
    subscriptionAdmin.assignRental.mockResolvedValue({ ok: true });
    await controller.assignRental(
      'org-1',
      { priceBookId: 'pb-1', lockVersion: 1 },
      'idem-1',
      { user: { id: 'ma-1' }, route: { path: '/assign-rental' } },
    );
    expect(subscriptionAdmin.assignRental).toHaveBeenCalled();
    expect(ProductsService.createForMasterAssignConvergence).toHaveBeenCalledWith(prisma);
    expect(syncFn).toHaveBeenCalledWith(
      expect.objectContaining({
        orgId: 'org-1',
        billingProductKey: 'RENTAL',
        actorUserId: 'ma-1',
      }),
    );
  });
});