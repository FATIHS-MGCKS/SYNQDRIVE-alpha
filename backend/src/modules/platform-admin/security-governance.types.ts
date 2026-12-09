export type SecurityAttentionCode =
  | 'MFA_MISSING'
  | 'MFA_REQUIRED'
  | 'ACCOUNT_LOCKED'
  | 'ACCOUNT_SUSPENDED'
  | 'PRIVILEGE_CHANGED';

export type GovernanceMfaState =
  | 'ENABLED'
  | 'DISABLED'
  | 'REQUIRED'
  | 'UNKNOWN'
  | 'NOT_SUPPORTED'
  | 'ACTION_REQUIRED';

export interface SecurityAttentionItem {
  code: SecurityAttentionCode;
  userId: string;
  displayName: string;
  email: string;
  message: string;
}

export interface SecurityAttentionSummaryDto {
  total: number;
  byCode: Record<SecurityAttentionCode, number>;
  topItems: SecurityAttentionItem[];
  generatedAt: string;
  mfaMasterAdminPolicyEnabled: boolean;
}

export interface GovernanceUserListItemDto {
  id: string;
  name: string;
  email: string;
  role: string;
  platformRole: string | null;
  organizationId: string;
  organizationName: string;
  accountState: string;
  status: string;
  mfaState: GovernanceMfaState;
  attentionCodes: SecurityAttentionCode[];
  lastActive: string | null;
  activeSessionCount: number;
}

/** Safe persisted global identity profile fields (no credentials / MFA). */
export interface GovernanceGlobalProfileDto {
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  mobile: string | null;
  address: string | null;
  language: string | null;
  timezone: string | null;
  dateFormat: string | null;
}

export interface GovernanceUserMembershipDto {
  membershipId: string;
  organizationId: string;
  organizationName: string;
  organizationStatus: string | null;
  organizationRoleId: string | null;
  role: string;
  roleLabel: string;
  status: string;
}

export interface GovernanceGlobalAccountLifecycleReadModel {
  globalAccountStatus: string;
  /** Persisted global status allows product eligibility (ACTIVE only). */
  globalAccountEligible: boolean;
  /** Global platform scope currently usable (requires ACTIVE; not an active-session proof). */
  platformAccessUsable: boolean;
  /** Any configured membership row shows ACTIVE membership status (not current org usability). */
  hasActiveMembershipRows: boolean;
  /** Organization product access currently usable (global eligibility + active membership + org not blocked). */
  organizationAccessUsable: boolean;
  /** State-machine candidate actions from persisted global status only. */
  allowedActions: Array<'GLOBAL_DEACTIVATE' | 'GLOBAL_SUSPEND' | 'GLOBAL_REACTIVATE'>;
  /** Lifecycle actions not categorically denied by static privileged-target policy. */
  lifecycleActionsPermitted: Array<'GLOBAL_DEACTIVATE' | 'GLOBAL_SUSPEND' | 'GLOBAL_REACTIVATE'>;
}

export interface GovernanceUserDetailDto extends GovernanceUserListItemDto {
  createdAt: string;
  globalAccountStatus: string;
  platformAccessUsable: boolean;
  globalAccountLifecycle: GovernanceGlobalAccountLifecycleReadModel;
  globalProfile: GovernanceGlobalProfileDto;
  memberships: GovernanceUserMembershipDto[];
  mfa: {
    enrolled: boolean;
    factorTypes: string[];
    recoveryCodesRemaining: number;
    enrollmentRequired: boolean;
    stepUpEnforced: boolean;
  };
  recentPrivilegedActivity: Array<{
    id: string;
    action: string;
    description: string;
    createdAt: string;
    result: string;
  }>;
}

export interface PlatformRoleSummaryDto {
  id: string;
  name: string;
  scope: 'platform';
  type: 'system';
  userCount: number;
  criticalCapabilities: string[];
  description: string;
  lastModified: string | null;
}

export interface OrgRoleSummaryDto {
  id: string;
  name: string;
  scope: 'organization';
  organizationId: string;
  organizationName: string;
  type: 'system' | 'custom';
  userCount: number;
  criticalCapabilities: string[];
  description: string | null;
  lastModified: string | null;
}

export interface GovernanceRoleDetailDto {
  id: string;
  name: string;
  scope: 'platform' | 'organization';
  organizationId: string | null;
  organizationName: string | null;
  type: 'system' | 'custom';
  description: string;
  userCount: number;
  criticalCapabilities: string[];
  permissionGroups: Array<{
    domain: string;
    capabilities: Array<{
      key: string;
      label: string;
      level: 'read' | 'write' | 'manage';
      critical: boolean;
    }>;
  }>;
  assignedUserIds: string[];
  lastModified: string | null;
  modifiedBy: string | null;
}
