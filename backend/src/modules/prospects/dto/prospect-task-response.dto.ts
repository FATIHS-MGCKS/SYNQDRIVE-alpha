import type { ProspectTask } from '@prisma/client';

export class ProspectTaskDto {
  id!: string;
  prospectId!: string;
  title!: string;
  dueAt?: Date | null;
  status!: ProspectTask['status'];
  assigneeUserId?: string | null;
  createdByUserId?: string | null;
  completedAt?: Date | null;
  createdAt!: Date;
  updatedAt!: Date;

  static fromEntity(row: ProspectTask): ProspectTaskDto {
    return {
      id: row.id,
      prospectId: row.prospectId,
      title: row.title,
      dueAt: row.dueAt,
      status: row.status,
      assigneeUserId: row.assigneeUserId,
      createdByUserId: row.createdByUserId,
      completedAt: row.completedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}