import type { ProspectActivity } from '@prisma/client';

export class ProspectActivityDto {
  id!: string;
  prospectId!: string;
  activityType!: ProspectActivity['activityType'];
  summary?: string | null;
  body?: string | null;
  occurredAt!: Date;
  createdByUserId?: string | null;
  createdAt!: Date;
  updatedAt!: Date;

  static fromEntity(row: ProspectActivity): ProspectActivityDto {
    return {
      id: row.id,
      prospectId: row.prospectId,
      activityType: row.activityType,
      summary: row.summary,
      body: row.body,
      occurredAt: row.occurredAt,
      createdByUserId: row.createdByUserId,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }
}