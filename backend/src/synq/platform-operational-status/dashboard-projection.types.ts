/** Shared dashboard projection DTOs (PAD-DEC-003 / P3-ARC-03). */

export type DashboardDomainStatusLevel = 'ok' | 'warning' | 'critical' | 'unknown';

export type DashboardIncidentSeverity = 'critical' | 'warning' | 'info';

export interface DashboardIncidentDto {
  id: string;
  severity: DashboardIncidentSeverity;
  summary: string;
  affectedComponent: string;
  impact: string;
  firstSeen: string;
  lastSeen: string;
  onsetAuthoritative?: boolean;
  evaluatedAt?: string;
  organizationIds: string[];
  organizationNames: string[];
  drilldownView: string;
  drilldownParams?: Record<string, string>;
}

export interface ResilienceStatusDto {
  generatedAt: string;
  overall: 'healthy' | 'warning' | 'critical' | 'unknown';
  postgres: {
    lastSuccessAt: string | null;
    status: 'ok' | 'stale' | 'failed' | 'unknown';
  };
  clickhouse: {
    lastSuccessAt: string | null;
    status: 'ok' | 'stale' | 'failed' | 'unknown';
  };
  offsite: {
    lastSyncAt: string | null;
    status: 'ok' | 'stale' | 'failed' | 'unknown';
  };
  restoreValidation: {
    lastRunAt: string | null;
    status: 'passed' | 'failed' | 'overdue' | 'unknown';
  };
  source: 'json' | 'prometheus_textfile' | 'none';
}

export interface PlatformHealthProjectionSource {
  readiness?: { status?: string; checks?: Record<string, { status?: string }> };
  queueMonitoring?: { availability?: string };
  queues?: Array<{ observation?: string; status?: string; failed?: number | null }>;
  alerts?: Array<{
    severity: string;
    summary?: string;
    title?: string;
    firstSeen?: string;
    lastSeen?: string;
    affectedComponent?: string;
    incidentSourceKey?: string;
    alertname?: string;
  }>;
  integrations?: {
    dimo?: {
      total?: number;
      disconnected?: number;
      tokenHealth?: { developer?: { status?: string } };
    };
  };
}

export interface BillingOverviewProjectionSource {
  failedPayments?: number | null;
  reconciliationDrifts?: number | null;
  pastDueSubscriptions: number;
  stripeSyncErrors: number;
  missingPaymentMethods: number;
}