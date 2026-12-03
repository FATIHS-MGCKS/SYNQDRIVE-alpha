/**
 * Platform Operations projection — incidents and domain chips (PAD-DEC-003).
 * Owned by Platform Ops; dashboard composes UI only.
 */
import type { PlatformAdminService } from './platform-admin.service';
import type { BillingAdminService } from '../billing/billing-admin.service';
import type {
  DashboardDomainStatusLevel,
  DashboardIncidentDto,
  DashboardIncidentSeverity,
  ResilienceStatusDto,
} from './platform-dashboard.types';

export function computeDomainStatus(input: {
  platformHealth: Awaited<ReturnType<PlatformAdminService['composePlatformHealthSnapshot']>> | null;
  billing: Awaited<ReturnType<BillingAdminService['getOverview']>> | null;
  resilience: ResilienceStatusDto;
  supportOpenTickets: number | null;
  moduleErrors: Partial<Record<string, string>>;
}): {
  domainStatus: {
    runtime: DashboardDomainStatusLevel;
    worker: DashboardDomainStatusLevel;
    dimo: DashboardDomainStatusLevel;
    billing: DashboardDomainStatusLevel;
    backup: DashboardDomainStatusLevel;
    support: DashboardDomainStatusLevel;
  };
} {
  const { platformHealth, billing, resilience, supportOpenTickets, moduleErrors } = input;

  let runtime: DashboardDomainStatusLevel = 'unknown';
  if (moduleErrors.platformHealth) {
    runtime = 'unknown';
  } else if (platformHealth) {
    const readinessStatus = platformHealth.readiness?.status;
    if (!readinessStatus) {
      runtime = 'unknown';
    } else {
      const checks = platformHealth.readiness?.checks ?? {};
      const hard = ['postgres', 'redis', 'workers', 'documentExtraction'] as const;
      const hasError = hard.some((k) => checks[k]?.status === 'error');
      if (hasError) runtime = 'critical';
      else if (readinessStatus === 'degraded') runtime = 'warning';
      else if (readinessStatus === 'ok') runtime = 'ok';
      else runtime = 'unknown';
    }
  }

  let worker: DashboardDomainStatusLevel = 'unknown';
  if (platformHealth && !moduleErrors.platformHealth) {
    const queueMonitoring = platformHealth.queueMonitoring as
      | { availability?: string }
      | undefined;
    const queuesObserved =
      queueMonitoring?.availability === 'observed' ||
      (platformHealth.queues?.some(
        (q: { observation?: string }) => q.observation === 'observed',
      ) ??
        false);
    if (!queuesObserved) {
      worker = 'unknown';
    } else {
      const queueCritical =
        platformHealth.queues?.filter((q: { status: string }) => q.status === 'critical')
          .length ?? 0;
      const queueWarning =
        platformHealth.queues?.filter((q: { status: string }) => q.status === 'warning').length ?? 0;
      if (queueCritical > 0) {
        worker = 'critical';
      } else if (queueWarning > 0) {
        worker = 'warning';
      } else {
        worker = 'ok';
      }
    }
  }

  let dimo: DashboardDomainStatusLevel = 'unknown';
  if (platformHealth && !moduleErrors.platformHealth) {
    const dimoIntegration = platformHealth.integrations?.dimo;
    const total = dimoIntegration?.total ?? 0;
    const token = dimoIntegration?.tokenHealth as
      | { developer?: { status?: string }; status?: string }
      | undefined;
    const developerStatus = token?.developer?.status ?? token?.status;
    const tokenCritical =
      developerStatus === 'ERROR' ||
      developerStatus === 'EXPIRED' ||
      developerStatus === 'critical' ||
      developerStatus === 'error' ||
      developerStatus === 'failed';
    const disconnected = dimoIntegration?.disconnected ?? 0;
    if (tokenCritical) dimo = 'critical';
    else if (total > 0 && disconnected > 0) dimo = 'warning';
    else if (total === 0) dimo = 'ok';
    else dimo = 'ok';
  }

  let billingStatus: DashboardDomainStatusLevel = 'unknown';
  if (moduleErrors.billing) {
    billingStatus = 'unknown';
  } else if (billing) {
    if ((billing.reconciliationDrifts ?? 0) > 0) {
      billingStatus = 'critical';
    } else if ((billing.failedPayments ?? 0) > 0) {
      billingStatus = 'warning';
    } else if (
      billing.pastDueSubscriptions > 0 ||
      billing.stripeSyncErrors > 0 ||
      billing.missingPaymentMethods > 0
    ) {
      billingStatus = 'warning';
    } else {
      billingStatus = 'ok';
    }
  }

  let backup: DashboardDomainStatusLevel = 'unknown';
  if (resilience.restoreValidation?.status === 'unknown' && resilience.postgres.status === 'ok') {
    backup = 'unknown';
  } else if (resilience.overall === 'critical') backup = 'critical';
  else if (resilience.overall === 'warning') backup = 'warning';
  else if (resilience.overall === 'healthy') backup = 'ok';
  else backup = 'unknown';

  let support: DashboardDomainStatusLevel = 'unknown';
  if (moduleErrors.support) {
    support = 'unknown';
  } else if (supportOpenTickets != null) {
    if (supportOpenTickets > 5) support = 'warning';
    else support = 'ok';
  }

  return {
    domainStatus: {
      runtime,
      worker,
      dimo,
      billing: billingStatus,
      backup,
      support,
    },
  };
}

export function buildDashboardIncidents(input: {
  platformHealth:
    | Awaited<ReturnType<PlatformAdminService['composePlatformHealthSnapshot']>>
    | Awaited<ReturnType<PlatformAdminService['getPlatformHealth']>>
    | null;
  billing: Awaited<ReturnType<BillingAdminService['getOverview']>> | null;
  resilience: ResilienceStatusDto;
  supportCriticalOpen: number;
  evaluatedAt: string;
}): DashboardIncidentDto[] {
  const incidents: DashboardIncidentDto[] = [];
  const detectionTime = input.evaluatedAt;

  const push = (incident: Omit<DashboardIncidentDto, 'id'> & { id: string }) => {
    incidents.push({
      ...incident,
      onsetAuthoritative: incident.onsetAuthoritative ?? false,
      evaluatedAt: incident.evaluatedAt ?? detectionTime,
    });
  };

  for (const alert of input.platformHealth?.alerts ?? []) {
    if (alert.severity === 'info') continue;
    const alertRecord = alert as {
      alertname?: string;
      title: string;
      incidentSourceKey?: string;
    };
    const alertKey =
      String(alertRecord.incidentSourceKey ?? alertRecord.title ?? alertRecord.alertname ?? 'alert').trim() ||
      'alert';
    const componentKey =
      alert.affectedComponent &&
      (['Polling', 'Workers', 'Platform'] as readonly string[]).includes(String(alert.affectedComponent))
        ? String(alert.affectedComponent)
        : 'Platform';
    const stableId = `incident:alert:${alertKey}:${componentKey}`;
    const authoritativeOnset = Boolean(alert.firstSeen && alert.lastSeen);
    push({
      id: stableId,
      severity: alert.severity as DashboardIncidentSeverity,
      summary: alert.summary ?? alert.title ?? 'Alert',
      affectedComponent: componentKey,
      impact: alert.summary ?? alert.title ?? '',
      firstSeen: alert.firstSeen ?? detectionTime,
      lastSeen: alert.lastSeen ?? detectionTime,
      onsetAuthoritative: authoritativeOnset,
      organizationIds: [],
      organizationNames: [],
      drilldownView: 'platform-ops',
      drilldownParams: { platformOps: 'diagnostics', platformOpsTab: 'alerts' },
    });
  }

  if (input.billing) {
    const failedPayments = input.billing.failedPayments;
    if (failedPayments != null && failedPayments > 0) {
      push({
        id: 'incident:source:billing-failed-payments',
        severity: 'warning',
        summary: `${failedPayments} historische fehlgeschlagene Zahlungsversuche`,
        affectedComponent: 'Billing',
        impact: 'Historische Zahlungsversuche',
        firstSeen: detectionTime,
        lastSeen: detectionTime,
        onsetAuthoritative: false,
        organizationIds: [],
        organizationNames: [],
        drilldownView: 'billing',
        drilldownParams: { masterBilling: 'invoices' },
      });
    }
    const reconciliationDrifts = input.billing.reconciliationDrifts;
    if (reconciliationDrifts != null && reconciliationDrifts > 0) {
      push({
        id: 'incident:source:billing-reconciliation-drifts',
        severity: 'critical',
        onsetAuthoritative: false,
        summary: `${reconciliationDrifts} offene Abgleichsabweichung(en)`,
        affectedComponent: 'Billing',
        impact: 'Stripe-Abgleich',
        firstSeen: detectionTime,
        lastSeen: detectionTime,
        organizationIds: [],
        organizationNames: [],
        drilldownView: 'billing',
        drilldownParams: { masterBilling: 'system-sync' },
      });
    }
    if (input.billing.pastDueSubscriptions > 0) {
      push({
        id: 'incident:source:billing-past-due-subscriptions',
        severity: 'warning',
        onsetAuthoritative: false,
        summary: `${input.billing.pastDueSubscriptions} überfällige Verträge`,
        affectedComponent: 'Billing',
        impact: 'Subscriptions Past Due',
        firstSeen: detectionTime,
        lastSeen: detectionTime,
        organizationIds: [],
        organizationNames: [],
        drilldownView: 'billing',
      });
    }
    const stripeSyncErrors = input.billing.stripeSyncErrors;
    if (stripeSyncErrors != null && stripeSyncErrors > 0) {
      push({
        id: 'incident:source:billing-stripe-sync-errors',
        severity: 'warning',
        onsetAuthoritative: false,
        summary: `${stripeSyncErrors} fehlgeschlagene Stripe-Webhooks`,
        affectedComponent: 'Stripe',
        impact: 'Webhook Sync',
        firstSeen: detectionTime,
        lastSeen: detectionTime,
        organizationIds: [],
        organizationNames: [],
        drilldownView: 'billing',
        drilldownParams: { masterBilling: 'system-sync' },
      });
    }
  }

  const queuesObserved =
    input.platformHealth?.queueMonitoring?.availability === 'observed' ||
    input.platformHealth?.queues?.some((q: { observation?: string }) => q.observation === 'observed');
  const queueCritical = queuesObserved
    ? (input.platformHealth?.queues?.filter((q: { status: string }) => q.status === 'critical') ?? [])
    : [];
  if (queueCritical.length > 0) {
    const failedSum = queueCritical.reduce(
      (s: number, q: { failed?: number | null }) => s + (q.failed ?? 0),
      0,
    );
    push({
      id: 'incident:source:workers-queue-critical',
      severity: 'critical',
      summary: `${queueCritical.length} Queue(s) kritisch · ${failedSum} fehlgeschlagene Jobs`,
      affectedComponent: 'Workers',
      impact: 'BullMQ',
      firstSeen: detectionTime,
      lastSeen: detectionTime,
      onsetAuthoritative: false,
      organizationIds: [],
      organizationNames: [],
      drilldownView: 'platform-ops',
      drilldownParams: { platformOps: 'processing', platformOpsTab: 'queues' },
    });
  }

  if (input.resilience.overall === 'critical') {
    push({
      id: 'incident:source:resilience-overall-critical',
      severity: 'critical',
      onsetAuthoritative: false,
      summary: 'Backup- oder Recovery-Status kritisch',
      affectedComponent: 'Backup',
      impact: 'Disaster Recovery',
      firstSeen: detectionTime,
      lastSeen: detectionTime,
      organizationIds: [],
      organizationNames: [],
      drilldownView: 'platform-ops',
      drilldownParams: { platformOps: 'resilience' },
    });
  } else if (input.resilience.overall === 'warning') {
    push({
      id: 'incident:source:resilience-overall-warning',
      severity: 'warning',
      onsetAuthoritative: false,
      summary: 'Backup- oder Offsite-Status veraltet',
      affectedComponent: 'Backup',
      impact: 'Resilience',
      firstSeen: detectionTime,
      lastSeen: detectionTime,
      organizationIds: [],
      organizationNames: [],
      drilldownView: 'platform-ops',
      drilldownParams: { platformOps: 'resilience' },
    });
  } else if (
    input.resilience.restoreValidation?.status === 'unknown' &&
    input.resilience.postgres.status === 'ok'
  ) {
    push({
      id: 'incident:source:resilience-restore-validation-unknown',
      severity: 'warning',
      onsetAuthoritative: false,
      summary: 'Wiederherstellungsvalidierung nicht gemeldet',
      affectedComponent: 'Backup',
      impact: 'Restore-Validierung unbekannt',
      firstSeen: detectionTime,
      lastSeen: detectionTime,
      organizationIds: [],
      organizationNames: [],
      drilldownView: 'platform-ops',
      drilldownParams: { platformOps: 'resilience' },
    });
  }

  if (input.supportCriticalOpen > 0) {
    push({
      id: 'incident:source:support-critical-open',
      severity: 'warning',
      onsetAuthoritative: false,
      summary: `${input.supportCriticalOpen} kritische Support-Tickets offen`,
      affectedComponent: 'Support',
      impact: 'Kunden-Support',
      firstSeen: detectionTime,
      lastSeen: detectionTime,
      organizationIds: [],
      organizationNames: [],
      drilldownView: 'support',
    });
  }

  const severityRank: Record<DashboardIncidentSeverity, number> = {
    critical: 0,
    warning: 1,
    info: 2,
  };
  return incidents.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);
}