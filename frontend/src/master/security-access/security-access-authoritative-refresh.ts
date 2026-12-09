/** Which authoritative GET surfaces to refresh after a privileged mutation (read-only). */
export type GovernanceAuthoritativeRefreshScope = {
  detail: boolean;
  sessions: boolean;
  usersList: boolean;
  attention: boolean;
};

export const REFRESH_AFTER_GLOBAL_LIFECYCLE: GovernanceAuthoritativeRefreshScope = {
  detail: true,
  sessions: true,
  usersList: true,
  attention: true,
};

export const REFRESH_AFTER_MEMBERSHIP_CHANGE: GovernanceAuthoritativeRefreshScope = {
  detail: true,
  sessions: false,
  usersList: true,
  attention: true,
};

export const REFRESH_AFTER_MEMBERSHIP_ROLE_CHANGE: GovernanceAuthoritativeRefreshScope = {
  detail: true,
  sessions: false,
  usersList: true,
  attention: true,
};

export const REFRESH_AFTER_SESSION_REVOKE: GovernanceAuthoritativeRefreshScope = {
  detail: false,
  sessions: true,
  usersList: true,
  attention: true,
};

export const REFRESH_AFTER_REVOKE_ALL: GovernanceAuthoritativeRefreshScope = {
  detail: true,
  sessions: true,
  usersList: true,
  attention: true,
};

export const REFRESH_AFTER_MFA_RESET: GovernanceAuthoritativeRefreshScope = {
  detail: true,
  sessions: false,
  usersList: true,
  attention: true,
};

export const REFRESH_AFTER_PROFILE_SAVE: GovernanceAuthoritativeRefreshScope = {
  detail: true,
  sessions: false,
  usersList: true,
  attention: false,
};

export const REFRESH_AFTER_USER_DELETE: GovernanceAuthoritativeRefreshScope = {
  detail: false,
  sessions: false,
  usersList: true,
  attention: true,
};

export function mergeRefreshScopes(
  ...scopes: GovernanceAuthoritativeRefreshScope[]
): GovernanceAuthoritativeRefreshScope {
  return scopes.reduce(
    (acc, s) => ({
      detail: acc.detail || s.detail,
      sessions: acc.sessions || s.sessions,
      usersList: acc.usersList || s.usersList,
      attention: acc.attention || s.attention,
    }),
    { detail: false, sessions: false, usersList: false, attention: false },
  );
}