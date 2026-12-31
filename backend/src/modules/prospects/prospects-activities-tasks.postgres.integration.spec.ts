/**
 * PRS-U-P6-008 — activities/tasks against real PostgreSQL.
 */
import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  BusinessType,
  PrismaClient,
  ProspectActivityType,
  ProspectPriority,
  ProspectStatus,
  ProspectTaskStatus,
  UserPlatformRole,
} from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import {
  assertProspectsDisposablePg,
  isProspectsP3PostgresIntegrationEnabled,
} from './testing/prospects-disposable-pg.helper';
import { ProspectCrmActivitiesTasksService } from './activities-tasks/prospect-crm-activities-tasks.service';
import { ProspectLeadScoreService } from './lead-score/prospect-lead-score.service';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';

const describePg = isProspectsP3PostgresIntegrationEnabled() ? describe : describe.skip;

describePg('ProspectCrmActivitiesTasksService — disposable PostgreSQL', () => {
  jest.setTimeout(120_000);

  let prisma: PrismaClient;
  let service: ProspectCrmActivitiesTasksService;
  let prospectId: string;

  beforeAll(async () => {
    assertProspectsDisposablePg();
    prisma = new PrismaClient();
    await prisma.$connect();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ProspectCrmActivitiesTasksService,
        ProspectLeadScoreService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(ProspectCrmActivitiesTasksService);
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  beforeEach(async () => {
    const ts = Date.now();
    const prospect = await prisma.prospect.create({
      data: {
        companyName: `PG Activities ${ts}`,
        businessType: BusinessType.RENTAL,
        status: ProspectStatus.NEW,
        priority: ProspectPriority.MEDIUM,
      },
    });
    prospectId = prospect.id;
  });

  afterEach(async () => {
    await prisma.prospectActivity.deleteMany({ where: { prospectId } });
    await prisma.prospectTask.deleteMany({ where: { prospectId } });
    await prisma.prospectLeadScore.deleteMany({ where: { prospectId } });
    await prisma.prospect.deleteMany({ where: { id: prospectId } });
  });

  it('persists activity and lists with cursor', async () => {
    const created = await service.createActivityAdmin(
      prospectId,
      { activityType: ProspectActivityType.NOTE, summary: 'First' },
      { userId: undefined },
    );
    await service.createActivityAdmin(prospectId, {
      activityType: ProspectActivityType.CALL,
      summary: 'Second',
    });

    const page = await service.listActivitiesAdmin(prospectId, { limit: 1 });
    expect(page.items).toHaveLength(1);
    expect(page.nextCursor).toBeTruthy();

    const page2 = await service.listActivitiesAdmin(prospectId, {
      limit: 10,
      cursor: page.nextCursor ?? undefined,
    });
    expect(page2.items.some((a) => a.id === created.id)).toBe(true);
  });

  it('filters overdue OPEN tasks server-side', async () => {
    const past = new Date(Date.now() - 86_400_000);
    await service.createTaskAdmin(prospectId, { title: 'Late', dueAt: past });
    await service.createTaskAdmin(prospectId, {
      title: 'Future',
      dueAt: new Date(Date.now() + 86_400_000),
    });

    const overdue = await service.listTasksAdmin(prospectId, { overdue: true });
    expect(overdue.items).toHaveLength(1);
    expect(overdue.items[0]?.title).toBe('Late');
  });

  it('enforces assign permission on assignee change', async () => {
    const task = await service.createTaskAdmin(prospectId, { title: 'Unassigned' });
    await expect(
      service.updateTaskAdmin(
        prospectId,
        task.id,
        { assigneeUserId: '00000000-0000-0000-0000-000000000099' },
        { platformPermissions: [] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const updated = await service.updateTaskAdmin(
      prospectId,
      task.id,
      { assigneeUserId: null, status: ProspectTaskStatus.DONE },
      {
        platformPermissions: [PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_TASK_ASSIGN],
      },
    );
    expect(updated.status).toBe(ProspectTaskStatus.DONE);
    expect(updated.completedAt).toBeTruthy();
  });

  it('allows MASTER_ADMIN assign without platformPermissions claim', async () => {
    const task = await service.createTaskAdmin(prospectId, { title: 'MA assign path' });
    const updated = await service.updateTaskAdmin(
      prospectId,
      task.id,
      { assigneeUserId: '00000000-0000-0000-0000-000000000099' },
      {
        platformRole: UserPlatformRole.MASTER_ADMIN,
        platformPermissions: [],
      },
    );
    expect(updated.assigneeUserId).toBe('00000000-0000-0000-0000-000000000099');
  });
});