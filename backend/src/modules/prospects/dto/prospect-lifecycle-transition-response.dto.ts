import { ProspectLifecycleTransition, ProspectStatus } from '@prisma/client';

export class ProspectLifecycleTransitionRecordDto {
  id!: string;
  prospectId!: string;
  fromStatus!: ProspectStatus | null;
  toStatus!: ProspectStatus;
  reasonCode!: string | null;
  nonLinearOverride!: boolean;
  actorUserId!: string | null;
  createdAt!: string;

  static fromEntity(row: ProspectLifecycleTransition): ProspectLifecycleTransitionRecordDto {
    return {
      id: row.id,
      prospectId: row.prospectId,
      fromStatus: row.fromStatus,
      toStatus: row.toStatus,
      reasonCode: row.reasonCode,
      nonLinearOverride: row.nonLinearOverride,
      actorUserId: row.actorUserId,
      createdAt: row.createdAt.toISOString(),
    };
  }
}