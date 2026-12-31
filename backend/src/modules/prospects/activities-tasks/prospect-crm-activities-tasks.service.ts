import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProspectTaskStatus, UserPlatformRole } from '@prisma/client';
import { PrismaService } from '@shared/database/prisma.service';
import { PLATFORM_PERMISSION_JWT_VALUES } from '@modules/users/platform-permissions/platform-permission.constants';
import { CreateProspectActivityDto } from '../dto/create-prospect-activity.dto';
import { CreateProspectTaskDto } from '../dto/create-prospect-task.dto';
import { UpdateProspectTaskDto } from '../dto/update-prospect-task.dto';
import { ProspectActivityDto } from '../dto/prospect-activity-response.dto';
import { ProspectTaskDto } from '../dto/prospect-task-response.dto';
import { ProspectLeadScoreService } from '../lead-score/prospect-lead-score.service';

const ACTIVE_PROSPECT_WHERE = { archivedAt: null } satisfies Prisma.ProspectWhereInput;

const DEFAULT_LIST_LIMIT = 50;
const MAX_LIST_LIMIT = 100;

export type ProspectCrmActivitiesTasksActor = {
  userId?: string;
  platformRole?: UserPlatformRole;
  platformPermissions?: string[];
};

@Injectable()
export class ProspectCrmActivitiesTasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly prospectLeadScores: ProspectLeadScoreService,
  ) {}

  async listActivitiesAdmin(
    prospectId: string,
    options: { cursor?: string; limit?: number },
  ): Promise<{ items: ProspectActivityDto[]; nextCursor: string | null }> {
    await this.requireActiveProspect(prospectId);
    const limit = Math.min(Math.max(options.limit ?? DEFAULT_LIST_LIMIT, 1), MAX_LIST_LIMIT);

    const rows = await this.prisma.prospectActivity.findMany({
      where: { prospectId },
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(options.cursor
        ? {
            cursor: { id: options.cursor },
            skip: 1,
          }
        : {}),
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? page[page.length - 1]?.id ?? null : null;

    return {
      items: page.map((row) => ProspectActivityDto.fromEntity(row)),
      nextCursor,
    };
  }

  async createActivityAdmin(
    prospectId: string,
    dto: CreateProspectActivityDto,
    actor?: ProspectCrmActivitiesTasksActor,
  ): Promise<ProspectActivityDto> {
    await this.requireActiveProspect(prospectId);
    const occurredAt = dto.occurredAt ?? new Date();

    const row = await this.prisma.prospectActivity.create({
      data: {
        prospectId,
        activityType: dto.activityType,
        summary: dto.summary ?? null,
        body: dto.body ?? null,
        occurredAt,
        createdByUserId: actor?.userId ?? null,
      },
    });

    void this.prospectLeadScores.scheduleRecalculateForProspectIds([prospectId], 'crm_activity');

    return ProspectActivityDto.fromEntity(row);
  }

  async listTasksAdmin(
    prospectId: string,
    options: {
      cursor?: string;
      limit?: number;
      status?: ProspectTaskStatus;
      overdue?: boolean;
    },
  ): Promise<{ items: ProspectTaskDto[]; nextCursor: string | null }> {
    await this.requireActiveProspect(prospectId);
    const limit = Math.min(Math.max(options.limit ?? DEFAULT_LIST_LIMIT, 1), MAX_LIST_LIMIT);

    const where: Prisma.ProspectTaskWhereInput = { prospectId };
    if (options.status) {
      where.status = options.status;
    }
    if (options.overdue === true) {
      where.status = ProspectTaskStatus.OPEN;
      where.dueAt = { lt: new Date() };
    }

    const rows = await this.prisma.prospectTask.findMany({
      where,
      orderBy: [{ dueAt: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(options.cursor
        ? {
            cursor: { id: options.cursor },
            skip: 1,
          }
        : {}),
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? page[page.length - 1]?.id ?? null : null;

    return {
      items: page.map((row) => ProspectTaskDto.fromEntity(row)),
      nextCursor,
    };
  }

  async createTaskAdmin(
    prospectId: string,
    dto: CreateProspectTaskDto,
    actor?: ProspectCrmActivitiesTasksActor,
  ): Promise<ProspectTaskDto> {
    await this.requireActiveProspect(prospectId);
    if (dto.assigneeUserId) {
      this.assertTaskAssignPermission(actor);
    }

    const row = await this.prisma.prospectTask.create({
      data: {
        prospectId,
        title: dto.title,
        dueAt: dto.dueAt ?? null,
        assigneeUserId: dto.assigneeUserId ?? null,
        createdByUserId: actor?.userId ?? null,
      },
    });

    return ProspectTaskDto.fromEntity(row);
  }

  async updateTaskAdmin(
    prospectId: string,
    taskId: string,
    dto: UpdateProspectTaskDto,
    actor?: ProspectCrmActivitiesTasksActor,
  ): Promise<ProspectTaskDto> {
    await this.requireActiveProspect(prospectId);
    const existing = await this.prisma.prospectTask.findFirst({
      where: { id: taskId, prospectId },
    });
    if (!existing) throw new NotFoundException('Prospect task not found');

    const assigneeChanging =
      dto.assigneeUserId !== undefined && dto.assigneeUserId !== existing.assigneeUserId;
    if (assigneeChanging) {
      this.assertTaskAssignPermission(actor);
    }

    const nextStatus = dto.status ?? existing.status;
    let completedAt = existing.completedAt;
    if (dto.status !== undefined) {
      if (dto.status === ProspectTaskStatus.DONE) {
        completedAt = new Date();
      } else if (dto.status === ProspectTaskStatus.OPEN) {
        completedAt = null;
      } else if (dto.status === ProspectTaskStatus.CANCELLED) {
        completedAt = null;
      }
    }

    const row = await this.prisma.prospectTask.update({
      where: { id: taskId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.dueAt !== undefined ? { dueAt: dto.dueAt } : {}),
        ...(dto.status !== undefined ? { status: nextStatus, completedAt } : {}),
        ...(dto.assigneeUserId !== undefined ? { assigneeUserId: dto.assigneeUserId } : {}),
      },
    });

    return ProspectTaskDto.fromEntity(row);
  }

  private assertTaskAssignPermission(actor?: ProspectCrmActivitiesTasksActor): void {
    if (actor?.platformRole === UserPlatformRole.MASTER_ADMIN) {
      return;
    }
    const claims = actor?.platformPermissions ?? [];
    if (!claims.includes(PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_TASK_ASSIGN)) {
      throw new ForbiddenException({
        code: 'PROSPECT_TASK_ASSIGN_FORBIDDEN',
        message: 'Task assignee changes require master.prospects.task.assign',
      });
    }
  }

  private async requireActiveProspect(prospectId: string): Promise<void> {
    const exists = await this.prisma.prospect.findFirst({
      where: { id: prospectId, ...ACTIVE_PROSPECT_WHERE },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Prospect not found');
  }
}