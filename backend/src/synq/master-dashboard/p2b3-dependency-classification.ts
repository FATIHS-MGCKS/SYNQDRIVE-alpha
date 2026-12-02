/**
 * P2B.3 dependency cancellation / admission classification (FIX03).
 * Caller deadline applies to all; only documented paths may receive AbortSignal.
 */
export type DashboardDependencyCancellationClass =
  | 'caller_deadline_only'
  | 'database_caller_deadline_only'
  | 'shared_service_caller_deadline_only';

export const DASHBOARD_DEPENDENCY_CLASSIFICATION = {
  platformHealth: 'shared_service_caller_deadline_only',
  billing: 'caller_deadline_only',
  support: 'caller_deadline_only',
  activity: 'database_caller_deadline_only',
  businessContext: 'database_caller_deadline_only',
  organizationsAttention: 'database_caller_deadline_only',
  connectivity: 'database_caller_deadline_only',
  dashboardComposer: 'caller_deadline_only',
} as const satisfies Record<string, DashboardDependencyCancellationClass>;