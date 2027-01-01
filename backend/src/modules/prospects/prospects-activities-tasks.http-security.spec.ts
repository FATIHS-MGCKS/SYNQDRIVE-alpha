import { Test } from '@nestjs/testing';
import { PlatformPermissionKey, ProspectActivityType, UserPlatformRole } from '@prisma/client';
import * as request from 'supertest';
import { MasterAdminMfaGuard } from '@shared/auth/master-admin-mfa.guard';
import { MasterProspectsPermissionGuard } from '@shared/auth/master-prospects-permission.guard';
import { PlatformPermissionService } from '@modules/users/platform-permissions/platform-permission.service';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import { MasterCatalogAdminAuditService } from '@modules/activity-log/master-catalog-admin-audit.service';
import { ActivityLogService } from '@modules/activity-log/activity-log.service';
import { MasterAdminAuditService } from '@modules/activity-log/master-admin-audit.service';
import { ProspectsController } from './prospects.controller';
import { ProspectsService } from './prospects.service';
import { ProspectLifecycleService } from './lifecycle/prospect-lifecycle.service';
import { ProspectCrmActivitiesTasksService } from './activities-tasks/prospect-crm-activities-tasks.service';
import {
  prospectsResearchCsvExportServiceProvider,
  prospectsResearchCsvImportBatchServiceProvider,
  prospectsResearchCsvImportConfirmServiceProvider,
  prospectsAiResearchReviewServiceProvider,
  prospectsAiResearchApplyPreviewServiceProvider,
  prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
  prospectsLeadScoreServiceProvider,
  prospectsResearchCsvImportPreviewServiceProvider,
  prospectsResearchCsvTemplateServiceProvider,
} from './prospects-research-csv-template.testing.stub';

describe('ProspectsController — activities/tasks HTTP', () => {
  const prospectId = '11111111-1111-1111-1111-111111111111';
  const taskId = '22222222-2222-2222-2222-222222222222';

  const platformPermissions = {
    hasActiveGrant: jest.fn(),
  };

  const crm = {
    listActivitiesAdmin: jest.fn(),
    createActivityAdmin: jest.fn(),
    listTasksAdmin: jest.fn(),
    createTaskAdmin: jest.fn(),
    updateTaskAdmin: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    platformPermissions.hasActiveGrant.mockResolvedValue(false);
    crm.listActivitiesAdmin.mockResolvedValue({ items: [], nextCursor: null });
    crm.createActivityAdmin.mockResolvedValue({
      id: 'act-1',
      prospectId,
      activityType: ProspectActivityType.NOTE,
      summary: 'note',
      body: null,
      occurredAt: new Date().toISOString(),
      createdByUserId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    crm.listTasksAdmin.mockResolvedValue({ items: [], nextCursor: null });
    crm.createTaskAdmin.mockResolvedValue({
      id: taskId,
      prospectId,
      title: 'Task',
      dueAt: null,
      status: 'OPEN',
      assigneeUserId: null,
      createdByUserId: null,
      completedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    crm.updateTaskAdmin.mockResolvedValue({
      id: taskId,
      prospectId,
      title: 'Task',
      dueAt: null,
      status: 'DONE',
      assigneeUserId: null,
      createdByUserId: null,
      completedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  async function createApp() {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProspectsController],
      providers: [
        MasterProspectsPermissionGuard,
        prospectsResearchCsvTemplateServiceProvider,
        prospectsResearchCsvImportPreviewServiceProvider,
        prospectsResearchCsvImportConfirmServiceProvider,
        prospectsResearchCsvExportServiceProvider,
        prospectsResearchCsvImportBatchServiceProvider,
        prospectsAiResearchReviewServiceProvider,
        prospectsAiResearchApplyPreviewServiceProvider,
        prospectsAiResearchApplyConfirmServiceProvider,
  prospectsAiResearchBatchAdmissionServiceProvider,
  prospectsAiResearchOutreachDraftAdmissionServiceProvider,
        prospectsLeadScoreServiceProvider,
        { provide: PlatformPermissionService, useValue: platformPermissions },
        { provide: ProspectsService, useValue: {} },
        { provide: ProspectLifecycleService, useValue: {} },
        { provide: ProspectCrmActivitiesTasksService, useValue: crm },
        { provide: MasterCatalogAdminAuditService, useValue: { recordMutation: jest.fn() } },
        { provide: MasterAdminAuditService, useValue: { record: jest.fn() } },
        { provide: ActivityLogService, useValue: { findMasterCatalogEntityAuditTimeline: jest.fn() } },
      ],
    })
      .overrideGuard(MasterAdminMfaGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const app = moduleRef.createNestApplication();
    app.use((req: { user?: unknown }, _res: unknown, next: () => void) => {
      req.user = (req as { headers?: { 'x-test-user'?: string } }).headers?.['x-test-user']
        ? JSON.parse((req as { headers: { 'x-test-user': string } }).headers['x-test-user'])
        : undefined;
      next();
    });
    app.setGlobalPrefix('api/v1');
    await app.init();
    return app;
  }

  function delegateUser(permissions: string[]) {
    return JSON.stringify({
      id: 'delegate-user',
      platformRole: UserPlatformRole.USER,
      platformPermissions: permissions,
    });
  }

  it('denies POST activity without activity.write grant', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(async (_userId, key) => {
      return key === PlatformPermissionKey.MASTER_PROSPECTS_READ;
    });
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/api/v1/admin/prospects/${prospectId}/activities`)
        .set('x-test-user', delegateUser([PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_READ]))
        .send({ activityType: ProspectActivityType.NOTE })
        .expect(403);
    } finally {
      await app.close();
    }
  });

  it('allows POST activity with activity.write grant', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(async (_userId, key) => {
      return key === PlatformPermissionKey.MASTER_PROSPECTS_ACTIVITY_WRITE;
    });
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .post(`/api/v1/admin/prospects/${prospectId}/activities`)
        .set(
          'x-test-user',
          delegateUser([PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_ACTIVITY_WRITE]),
        )
        .send({ activityType: ProspectActivityType.NOTE, summary: 'hello' })
        .expect(201);
    } finally {
      await app.close();
    }
  });

  it('allows PATCH task with task.write grant', async () => {
    platformPermissions.hasActiveGrant.mockImplementation(async (_userId, key) => {
      return key === PlatformPermissionKey.MASTER_PROSPECTS_TASK_WRITE;
    });
    const app = await createApp();
    try {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/prospects/${prospectId}/tasks/${taskId}`)
        .set(
          'x-test-user',
          delegateUser([PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_TASK_WRITE]),
        )
        .send({ status: 'DONE' })
        .expect(200);
    } finally {
      await app.close();
    }
  });
});
