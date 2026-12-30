import { PlatformPermissionKey } from '@prisma/client';

/**
 * Conceptual IAM slugs per `architecture/prospects/SECURITY_COMPLIANCE_CONTRACT.md`.
 * Persisted enum + JWT values exist only for permissions wired in P3 (see `WIRED_PLATFORM_KEYS`).
 */
export const MASTER_PROSPECTS_PERMISSION_SLUGS = {
  READ: 'master.prospects.read',
  WRITE: 'master.prospects.write',
  IMPORT: 'master.prospects.import',
  EXPORT_RESEARCH: 'master.prospects.export.research',
  EXPORT_COMPLIANCE: 'master.prospects.export.compliance',
  AI_RESEARCH: 'master.prospects.ai.research',
  AI_ADMIT: 'master.prospects.ai.admit',
  LIFECYCLE: 'master.prospects.lifecycle',
  ACTIVITY_WRITE: 'master.prospects.activity.write',
  TASK_WRITE: 'master.prospects.task.write',
  TASK_ASSIGN: 'master.prospects.task.assign',
  ASSIGN: 'master.prospects.assign',
  CONTACT_POLICY: 'master.prospects.contact_policy',
  CONVERT: 'master.prospects.convert',
  RETENTION_ADMIN: 'master.prospects.retention.admin',
} as const;

/** PlatformPermissionKey rows provisioned in PRS-U-P3-005 (JWT + DB grants). */
export const MASTER_PROSPECTS_WIRED_PLATFORM_KEYS = {
  READ: PlatformPermissionKey.MASTER_PROSPECTS_READ,
  WRITE: PlatformPermissionKey.MASTER_PROSPECTS_WRITE,
  IMPORT: PlatformPermissionKey.MASTER_PROSPECTS_IMPORT,
  EXPORT_RESEARCH: PlatformPermissionKey.MASTER_PROSPECTS_EXPORT_RESEARCH,
  LIFECYCLE: PlatformPermissionKey.MASTER_PROSPECTS_LIFECYCLE,
  ACTIVITY_WRITE: PlatformPermissionKey.MASTER_PROSPECTS_ACTIVITY_WRITE,
  TASK_WRITE: PlatformPermissionKey.MASTER_PROSPECTS_TASK_WRITE,
  TASK_ASSIGN: PlatformPermissionKey.MASTER_PROSPECTS_TASK_ASSIGN,
  CONVERT: PlatformPermissionKey.MASTER_PROSPECTS_CONVERT,
  RETENTION_ADMIN: PlatformPermissionKey.MASTER_PROSPECTS_RETENTION_ADMIN,
} as const;

export type MasterProspectsWiredPlatformKey =
  (typeof MASTER_PROSPECTS_WIRED_PLATFORM_KEYS)[keyof typeof MASTER_PROSPECTS_WIRED_PLATFORM_KEYS];

export const MASTER_PROSPECTS_SLUG_BY_PLATFORM_KEY: Record<
  MasterProspectsWiredPlatformKey,
  (typeof MASTER_PROSPECTS_PERMISSION_SLUGS)[keyof typeof MASTER_PROSPECTS_PERMISSION_SLUGS]
> = {
  [PlatformPermissionKey.MASTER_PROSPECTS_READ]: MASTER_PROSPECTS_PERMISSION_SLUGS.READ,
  [PlatformPermissionKey.MASTER_PROSPECTS_WRITE]: MASTER_PROSPECTS_PERMISSION_SLUGS.WRITE,
  [PlatformPermissionKey.MASTER_PROSPECTS_IMPORT]: MASTER_PROSPECTS_PERMISSION_SLUGS.IMPORT,
  [PlatformPermissionKey.MASTER_PROSPECTS_EXPORT_RESEARCH]:
    MASTER_PROSPECTS_PERMISSION_SLUGS.EXPORT_RESEARCH,
  [PlatformPermissionKey.MASTER_PROSPECTS_LIFECYCLE]: MASTER_PROSPECTS_PERMISSION_SLUGS.LIFECYCLE,
  [PlatformPermissionKey.MASTER_PROSPECTS_ACTIVITY_WRITE]:
    MASTER_PROSPECTS_PERMISSION_SLUGS.ACTIVITY_WRITE,
  [PlatformPermissionKey.MASTER_PROSPECTS_TASK_WRITE]: MASTER_PROSPECTS_PERMISSION_SLUGS.TASK_WRITE,
  [PlatformPermissionKey.MASTER_PROSPECTS_TASK_ASSIGN]: MASTER_PROSPECTS_PERMISSION_SLUGS.TASK_ASSIGN,
  [PlatformPermissionKey.MASTER_PROSPECTS_CONVERT]: MASTER_PROSPECTS_PERMISSION_SLUGS.CONVERT,
  [PlatformPermissionKey.MASTER_PROSPECTS_RETENTION_ADMIN]:
    MASTER_PROSPECTS_PERMISSION_SLUGS.RETENTION_ADMIN,
};