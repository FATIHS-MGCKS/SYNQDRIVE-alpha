import type { GovernanceUserDetailDto } from './types';

export type AuthoritativeUserDetailReadResult =
  | { status: 'success'; targetUserId: string; detail: GovernanceUserDetailDto }
  | { status: 'not_found'; targetUserId: string }
  | { status: 'failed'; targetUserId: string; error: string }
  | { status: 'stale'; targetUserId: string };