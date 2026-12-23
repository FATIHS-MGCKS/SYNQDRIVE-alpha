import { PlatformPermissionKey } from '@prisma/client';
import { PLATFORM_PERMISSION_JWT_VALUES } from './platform-permission.constants';

export const MASTER_PROSPECTS_PLATFORM_PERMISSION_JWT_VALUES = [
  PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_READ,
  PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_WRITE,
  PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_IMPORT,
  PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_CONVERT,
  PLATFORM_PERMISSION_JWT_VALUES.MASTER_PROSPECTS_RETENTION_ADMIN,
] as const;

export function userHasMasterProspectsPlatformPermissionClaim(
  platformPermissions: string[],
): boolean {
  return MASTER_PROSPECTS_PLATFORM_PERMISSION_JWT_VALUES.some((value) =>
    platformPermissions.includes(value),
  );
}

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
  [PlatformPermissionKey.MASTER_PROSPECTS_CONVERT]: MASTER_PROSPECTS_PERMISSION_SLUGS.CONVERT,
  [PlatformPermissionKey.MASTER_PROSPECTS_RETENTION_ADMIN]:
    MASTER_PROSPECTS_PERMISSION_SLUGS.RETENTION_ADMIN,
};