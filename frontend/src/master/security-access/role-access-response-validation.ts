import type { GovernanceMembershipRoleAccessDto } from './types';

export type RoleAccessValidationCode =
  | 'TARGET_USER_MISMATCH'
  | 'MEMBERSHIP_MISMATCH'
  | 'GLOBAL_IDENTITY_MISMATCH'
  | 'MEMBERSHIP_NESTED_MISMATCH'
  | 'ORGANIZATION_MISMATCH'
  | 'MALFORMED_RESPONSE';

export function validateMembershipRoleAccessResponse(
  res: GovernanceMembershipRoleAccessDto,
  expected: { targetUserId: string; membershipId: string; organizationId?: string },
): RoleAccessValidationCode | null {
  if (
    !res?.targetUserId ||
    !res.membershipId ||
    !res.organization?.id ||
    !res.membership?.id ||
    !res.globalIdentity?.id ||
    !res.permissions ||
    typeof res.permissions !== 'object'
  ) {
    return 'MALFORMED_RESPONSE';
  }
  if (res.targetUserId !== expected.targetUserId) return 'TARGET_USER_MISMATCH';
  if (res.membershipId !== expected.membershipId) return 'MEMBERSHIP_MISMATCH';
  if (res.globalIdentity?.id && res.globalIdentity.id !== expected.targetUserId) {
    return 'GLOBAL_IDENTITY_MISMATCH';
  }
  if (res.membership?.id && res.membership.id !== expected.membershipId) {
    return 'MEMBERSHIP_NESTED_MISMATCH';
  }
  if (
    expected.organizationId &&
    res.organization?.id &&
    res.organization.id !== expected.organizationId
  ) {
    return 'ORGANIZATION_MISMATCH';
  }
  return null;
}