/**
 * OPD-02 free-license governance runtime registry (SUB-P2-PR-022).
 * Numeric delegation thresholds are never invented here — fail-closed until Owner arms env.
 */

export const OPD02_FREE_LICENSE_GOVERNANCE_ENV = 'OPD02_FREE_LICENSE_GOVERNANCE';

export const OPD02_DELEGATION_ACTOR_IDS_ENV = 'OPD02_FREE_LICENSE_DELEGATION_ACTOR_IDS';

/** Must be `'1'` together with explicit max duration — no default day count. */
export const OPD02_NUMERIC_THRESHOLDS_OWNER_APPROVED_ENV =
  'OPD02_FREE_LICENSE_NUMERIC_THRESHOLDS_OWNER_APPROVED';

/** Owner-approved maximum grant duration in calendar days (string integer). */
export const OPD02_MAX_GRANT_DURATION_DAYS_ENV = 'OPD02_FREE_LICENSE_MAX_GRANT_DURATION_DAYS';

export const FREE_LICENSE_FINANCIAL_PERMISSION_SLUG = 'billing:free-license:write' as const;

export const FREE_LICENSE_MARKER_TYPE = 'FREE_LICENSE_EXCEPTION' as const;

export const FREE_LICENSE_GRANT_STATUS = {
  ACTIVE: 'ACTIVE',
  REVOKED: 'REVOKED',
  EXPIRED: 'EXPIRED',
} as const satisfies Record<string, 'ACTIVE' | 'REVOKED' | 'EXPIRED'>;

export type FreeLicenseGrantStatus =
  (typeof FREE_LICENSE_GRANT_STATUS)[keyof typeof FREE_LICENSE_GRANT_STATUS];

export const FREE_LICENSE_AUDIT_ACTION = {
  GRANT: 'GRANT',
  REVOKE: 'REVOKE',
  EXPIRE: 'EXPIRE',
} as const;

export type FreeLicenseAuditAction =
  (typeof FREE_LICENSE_AUDIT_ACTION)[keyof typeof FREE_LICENSE_AUDIT_ACTION];

export function isOpd02FreeLicenseGovernanceActive(env: NodeJS.ProcessEnv = process.env): boolean {
  return env[OPD02_FREE_LICENSE_GOVERNANCE_ENV] === '1' || env[OPD02_FREE_LICENSE_GOVERNANCE_ENV] === 'true';
}

export function parseDelegationActorAllowlist(env: NodeJS.ProcessEnv = process.env): ReadonlySet<string> {
  const raw = env[OPD02_DELEGATION_ACTOR_IDS_ENV] ?? '';
  const ids = raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  return new Set(ids);
}

export function hasOpd02DelegationProfile(
  actorUserId: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (!actorUserId) return false;
  return parseDelegationActorAllowlist(env).has(actorUserId);
}

/**
 * Owner-explicit numeric threshold gate. Returns null when thresholds are not armed
 * (fail-closed — grants must be denied).
 */
export function resolveOwnerApprovedMaxGrantDurationDays(
  env: NodeJS.ProcessEnv = process.env,
): number | null {
  if (env[OPD02_NUMERIC_THRESHOLDS_OWNER_APPROVED_ENV] !== '1') {
    return null;
  }
  const raw = env[OPD02_MAX_GRANT_DURATION_DAYS_ENV];
  if (raw == null || raw === '') {
    return null;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0 || !Number.isInteger(parsed)) {
    return null;
  }
  return parsed;
}

export function areNumericDelegationThresholdsConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return resolveOwnerApprovedMaxGrantDurationDays(env) != null;
}