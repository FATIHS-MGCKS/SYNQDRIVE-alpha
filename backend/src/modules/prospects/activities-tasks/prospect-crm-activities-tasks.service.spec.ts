import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ProspectActivityType, ProspectTaskStatus, UserPlatformRole } from '@prisma/client';
import { ProspectCrmActivitiesTasksService } from './prospect-crm-activities-tasks.service';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';

describe('ProspectCrmActivitiesTasksService', () => {
  const prospectId = 'p-1';

  const prisma = {
    prospect: {
      findFirst: jest.fn(),
    },
    prospectActivity: {
      findMany: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    prospectTask: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };

  const prospectLeadScores = {
    scheduleRecalculateForProspectIds: jest.fn().mockResolvedValue(undefined),
  };

  let service: ProspectCrmActivitiesTasksService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.prospect.findFirst.mockResolvedValue({ id: prospectId });
    service = new ProspectCrmActivitiesTasksService(
      prisma as never,
      prospectLeadScores as never,
    );
  });

  it('rejects create when prospect missing', async () => {
    prisma.prospect.findFirst.mockResolvedValue(null);
    await expect(
      service.createActivityAdmin(prospectId, { activityType: ProspectActivityType.NOTE }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('creates activity and schedules lead score recalc', async () => {
    const occurredAt = new Date('2026-01-01T12:00:00Z');
    prisma.prospectActivity.create.mockResolvedValue({
      id: 'a-1',
      prospectId,
      activityType: ProspectActivityType.CALL,
      summary: 'Call',
      body: null,
      occurredAt,
      createdByUserId: 'u-1',
      createdAt: occurredAt,
      updatedAt: occurredAt,
    });

    const row = await service.createActivityAdmin(
      prospectId,
      { activityType: ProspectActivityType.CALL, summary: 'Call', occurredAt },
      { userId: 'u-1' },
    );

    expect(row.id).toBe('a-1');
    expect(prospectLeadScores.scheduleRecalculateForProspectIds).toHaveBeenCalledWith(
      [prospectId],
      'crm_activity',
    );
  });

  it('requires task assign permission when setting assignee on create', async () => {
    await expect(
      service.createTaskAdmin(
        prospectId,
        { title: 'Follow up', assigneeUserId: 'u-2' },
        { platformPermissions: [] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    prisma.prospectTask.create.mockResolvedValue({
      id: 't-1',
      prospectId,
      title: 'Follow up',
      dueAt: null,
      status: ProspectTaskStatus.OPEN,
      assigneeUserId: 'u-2',
      createdByUserId: 'u-1',
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const created = await service.createTaskAdmin(
      prospectId,
      { title: 'Follow up', assigneeUserId: 'u-2' },
      {
        platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_TASK_ASSIGN],
      },
    );
    expect(created.assigneeUserId).toBe('u-2');
  });

  it('allows MASTER_ADMIN to set assignee without delegated task.assign claim', async () => {
    prisma.prospectTask.create.mockResolvedValue({
      id: 't-ma',
      prospectId,
      title: 'Assign as MA',
      dueAt: null,
      status: ProspectTaskStatus.OPEN,
      assigneeUserId: 'u-2',
      createdByUserId: 'ma-1',
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const created = await service.createTaskAdmin(
      prospectId,
      { title: 'Assign as MA', assigneeUserId: 'u-2' },
      {
        userId: 'ma-1',
        platformRole: UserPlatformRole.MASTER_ADMIN,
        platformPermissions: [],
      },
    );
    expect(created.assigneeUserId).toBe('u-2');
  });

  it('sets completedAt when marking task DONE', async () => {
    prisma.prospectTask.findFirst.mockResolvedValue({
      id: 't-1',
      prospectId,
      title: 'X',
      dueAt: null,
      status: ProspectTaskStatus.OPEN,
      assigneeUserId: null,
      createdByUserId: null,
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    prisma.prospectTask.update.mockImplementation(async ({ data }) => ({
      id: 't-1',
      prospectId,
      title: 'X',
      dueAt: null,
      status: data.status,
      assigneeUserId: null,
      createdByUserId: null,
      completedAt: data.completedAt,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const updated = await service.updateTaskAdmin(
      prospectId,
      't-1',
      { status: ProspectTaskStatus.DONE },
      { platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_TASK_WRITE] },
    );
    expect(updated.status).toBe(ProspectTaskStatus.DONE);
    expect(updated.completedAt).toBeInstanceOf(Date);
  });
});