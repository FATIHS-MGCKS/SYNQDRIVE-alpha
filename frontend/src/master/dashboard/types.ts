export type DashboardDomainStatusLevel = 'ok' | 'warning' | 'critical' | 'unknown';

export type DashboardOverallStatus = 'healthy' | 'warning' | 'critical' | 'unknown';

export type DashboardIncidentSeverity = 'critical' | 'warning' | 'info';

export interface DashboardIncidentDto {
  id: string;
  severity: DashboardIncidentSeverity;
  summary: string;
  affectedComponent: string;
  impact: string;
  firstSeen: string;
  lastSeen: string;
  /** When true, firstSeen/lastSeen are source-attested onset times (not composition time). */
  onsetAuthoritative?: boolean;
  evaluatedAt?: string;
  organizationIds: string[];
  organizationNames: string[];
  drilldownView: string;
  drilldownParams?: Record<string, string>;
}

export interface DashboardDomainStatusDto {
  runtime: DashboardDomainStatusLevel;
  worker: DashboardDomainStatusLevel;
  dimo: DashboardDomainStatusLevel;
  billing: DashboardDomainStatusLevel;
  backup: DashboardDomainStatusLevel;
  support: DashboardDomainStatusLevel;
}

export interface ConnectivityPlatformSummaryDto {
  generatedAt: string;
  providerScope?: 'DIMO_LINKED_ONLY';
  dimoLinkedVehicles: number;
  freshness: {
    live: number;
    standby: number;
    signal_delayed: number;
    offline: number;
    no_signal: number;
  };
  platform: {
    dimoTotal: number | null;
    dimoConnected: number | null;
    dimoDisconnected: number | null;
    pollErrorRatePercent: number | null;
    tokenHealthStatus: string;
  };
}

export interface ResilienceStatusDto {
  generatedAt: string;
  overall: 'healthy' | 'warning' | 'critical' | 'unknown';
  postgres: { lastSuccessAt: string | null; status: 'ok' | 'stale' | 'failed' | 'unknown' };
  clickhouse: { lastSuccessAt: string | null; status: 'ok' | 'stale' | 'failed' | 'unknown' };
  offsite: { lastSyncAt: string | null; status: 'ok' | 'stale' | 'failed' | 'unknown' };
  restoreValidation: { lastRunAt: string | null; status: 'passed' | 'failed' | 'overdue' | 'unknown' };
  source: 'json' | 'prometheus_textfile' | 'none';
}

export interface OrganizationAttentionDto {
  organizationId: string;
  organizationName: string;
  reasons: string[];
  severity: 'critical' | 'warning';
  drilldownView: string;
  drilldownParams?: Record<string, string>;
}

export interface DashboardActivityHighlightDto {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  description: string;
  organizationId: string | null;
  organizationName: string | null;
  createdAt: string;
  drilldownView: string | null;
  drilldownParams?: Record<string, string>;
}

export interface DashboardBusinessContextDto {
  activeOrganizations: number;
  totalUsers: number;
  totalProspects: number;
  mrr: number | null;
  mrrIncomplete: boolean;
  mrrIncompleteReason: string | null;
}

export interface DashboardSupportSnapshotDto {
  openTickets: number;
  criticalOpen: number;
  newest: Array<{
    id: string;
    ticketNumber: number;
    subject: string;
    status: string;
    priority: string;
    reporterName: string | null;
    reporterEmail: string | null;
    organizationName: string | null;
    lastActivityAt: string | null;
    createdAt: string;
  }>;
}

export interface AdminBillingOverviewSnapshot {
  mrr: number;
  activeSubscriptions: number;
  trialingSubscriptions: number;
  pastDueSubscriptions: number;
  openInvoices: number;
  missingPaymentMethods: number;
  stripeSyncErrors: number;
  failedPayments?: number;
  reconciliationDrifts?: number;
  failedEmailDeliveries?: number;
  mrrIncomplete?: boolean;
  mrrIncompleteReason?: string | null;
}

export interface MasterDashboardOperationalDto {
  generatedAt: string;
  observations?: {
    snapshotGeneratedAt?: string;
    incidentsEvaluatedAt?: string;
    platformHealthComposedAt?: string | null;
    platformHealthObservedAt?: string | null;
    readinessObservedAt?: string | null;
    monitoringObservedAt?: string | null;
    alertsObservedAt?: string | null;
    queueObservedAt?: string | null;
    readinessCollectedInComposition?: boolean;
    monitoringHistoricalWindowQueriedInComposition?: boolean;
    alertsLiveCompositionFetch?: boolean;
    monitoringCollectedInComposition?: boolean;
    incidentsListComplete?: boolean;
    clientMustNotTreatGeneratedAtAsSourceObservation?: boolean;
  };
  statusEvaluation?: {
    aggregate: string;
    overall: DashboardOverallStatus;
    coverage?: string;
    evaluatedAt: string;
  };
  lastKnownCritical?: {
    summary: string;
    affectedComponent: string;
    observedAt: string;
    uncertain: boolean;
  } | null;
  overallStatus: DashboardOverallStatus;
  incidentSummary: {
    count: number;
    highestSeverity: DashboardIncidentSeverity | null;
    affectedOrganizationCount: number;
  };
  domainStatus: DashboardDomainStatusDto;
  incidents: DashboardIncidentDto[];
  platformHealth: Record<string, unknown> | null;
  billing: AdminBillingOverviewSnapshot | null;
  connectivity: ConnectivityPlatformSummaryDto | null;
  resilience: ResilienceStatusDto;
  organizationsAttention: OrganizationAttentionDto[];
  support: DashboardSupportSnapshotDto | null;
  activity: DashboardActivityHighlightDto[];
  businessContext: DashboardBusinessContextDto | null;
  moduleErrors: Partial<Record<string, string>>;
  moduleErrorDetails?: Partial<
    Record<
      string,
      {
        code: string;
        correlationId: string;
        dependency: string;
      }
    >
  >;
  correlationId?: string;
  historicalModuleErrors?: Partial<Record<string, string>>;
}
