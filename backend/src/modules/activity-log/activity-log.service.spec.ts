import { ActivityLogService } from './activity-log.service';
import { MasterAdminAuditAction } from './master-admin-audit.contract';

describe('ActivityLogService — master catalog entity audit timeline', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';

  const prisma = {
    activityLog: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };

  let service: ActivityLogService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ActivityLogService(prisma as never);
    prisma.activityLog.findMany.mockResolvedValue([]);
    prisma.activityLog.count.mockResolvedValue(0);
  });

  it('queries activity_log by entityId and MASTER_PROSPECT_CATALOG_MUTATION', async () => {
    await service.findMasterCatalogEntityAuditTimeline({
      entityId: prospectId,
      catalogAuditAction: MasterAdminAuditAction.MASTER_PROSPECT_CATALOG_MUTATION,
      page: 1,
      limit: 20,
    });

    expect(prisma.activityLog.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          entityId: prospectId,
          AND: [
            {
              metaJson: {
                path: ['auditAction'],
                equals: MasterAdminAuditAction.MASTER_PROSPECT_CATALOG_MUTATION,
              },
            },
          ],
        },
        orderBy: { createdAt: 'desc' },
      }),
    );
    expect(prisma.activityLog.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ entityId: prospectId }),
      }),
    );
  });
});