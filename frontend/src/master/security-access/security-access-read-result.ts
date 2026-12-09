import type {
  GovernanceUserDetailDto,
  GovernanceUserSessionDto,
  SecurityAttentionSummaryDto,
} from './types';

export type AuthoritativeUsersListReadResult =
  | { status: 'success' }
  | { status: 'failed'; error: string }
  | { status: 'stale' }
  | { status: 'not_required' };

export type AuthoritativeUserDetailReadResult =
  | { status: 'success'; targetUserId: string; detail: GovernanceUserDetailDto }
  | { status: 'not_found'; targetUserId: string }
  | { status: 'failed'; targetUserId: string; error: string }
  | { status: 'stale'; targetUserId: string };

export type AuthoritativeSessionsReadResult =
  | { status: 'success'; targetUserId: string; sessions: GovernanceUserSessionDto[] }
  | { status: 'failed'; targetUserId: string; error: string }
  | { status: 'stale'; targetUserId: string }
  | { status: 'not_required' };

export type AuthoritativeAttentionReadResult =
  | { status: 'success'; data: SecurityAttentionSummaryDto }
  | { status: 'failed'; error: string }
  | { status: 'stale' }
  | { status: 'not_required' };