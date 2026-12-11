import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { MasterDashboardP2b3RuntimeConfig } from '@config/master-dashboard-p2b3.config';
import { BillingStatus, OrganizationStatus } from '@prisma/client';
import * as fs from 'fs';
import { PrismaService } from '@shared/database/prisma.service';
import { BillingAdminService } from '../billing/billing-admin.service';
import { SupportService } from '../support/support.service';
import { PlatformAdminService } from './platform-admin.service';
import { mapDimoDeveloperTokenStatus } from '../../synq/platform-operational-status/operational-status-contract';
import {
  buildDashboardIncidents,
  computeDomainStatus,
} from './platform-operational-status.projection';
import type {
  DashboardIncidentSeverity,
  ResilienceStatusDto,
} from './platform-dashboard.types';
import {
  createComposerDeadline,
  withCallerDeadline,
  withComposerCallerDeadline,
  type ComposerDeadlineContext,
} from '../../synq/master-dashboard/p2b3-deadline';
import {
  buildConsumerModuleErrorDetails,
  createMasterDashboardCorrelationId,
  moduleErrorFromDependencyFailure,
  platformHealthSnapshotForIncidentComposition,
  projectPlatformHealthForConsumer,
} from '../../synq/master-dashboard/p2b4-consumer-safe-error';
import { configureDashboardDependencyAdmission } from '../../synq/master-dashboard/p2b3-dependency-admission';
import {
  assertMasterDashboardP2b3Budgets,
  type MasterDashboardP2b3Budget,
} from '../../synq/master-dashboard/p2b3-deadline-budget.config';
import { MasterDashboardReadModelComposer } from './master-dashboard-read-model/master-dashboard-read-model.composer';
import { assertMasterDashboardP3PerfAgainstP2b3Deadlines } from './master-dashboard-read-model/perf/master-dashboard-p3-performance-p2b3-alignment';
import type { MasterDashboardV2ReadModelEnvelope } from './master-dashboard-read-model/master-dashboard-read-model.types';

const BACKUP_OK_MAX_AGE_MS = 26 * 60 * 60 * 1000;
const BACKUP_STALE_MAX_AGE_MS = 48 * 60 * 60 * 1000;
const BACKUP_CRITICAL_MAX_AGE_MS = 72 * 60 * 60 * 1000;

@Injectable()
export class PlatformResilienceStatusService {
  private readonly logger = new Logger(PlatformResilienceStatusService.name);

  constructor(private readonly config: ConfigService) {}

  getResilienceStatus(): ResilienceStatusDto {
    const now = new Date();
    const jsonPath = this.config.get<string>('SYNQDRIVE_RESILIENCE_STATUS_JSON');
    if (jsonPath) {
      try {
        const raw = fs.readFileSync(jsonPath, 'utf8');
        const parsed = JSON.parse(raw) as Partial<ResilienceStatusDto>;
        return this.normalizeResilience(parsed, now, 'json');
      } catch (err: unknown) {
        this.logger.warn(
          `Resilience JSON unreadable at ${jsonPath}: ${(err as Error).message}`,
        );
      }
    }

    const promPath =
      this.config.get<string>('SYNQDRIVE_BACKUP_PROM_TEXTFILE') ??
      '/opt/synqdrive/shared/node-exporter-textfile/synqdrive_backup.prom';

    const pgTs = this.readPrometheusGauge(promPath, 'synqdrive_backup_last_success_timestamp');
    if (pgTs != null) {
      const lastSuccessAt = new Date(pgTs * 1000).toISOString();
      const ageMs = now.getTime() - pgTs * 1000;
      const pgStatus = this.backupAgeStatus(ageMs);
      const restoreStatus = 'unknown' as const;
      const overall =
        pgStatus === 'failed'
          ? 'critical'
          : pgStatus === 'stale'
            ? 'warning'
            : restoreStatus === 'unknown'
              ? 'unknown'
              : 'healthy';
      return {
        generatedAt: now.toISOString(),
        overall,
        postgres: { lastSuccessAt, status: pgStatus },
        clickhouse: { lastSuccessAt: null, status: 'unknown' },
        offsite: { lastSyncAt: null, status: 'unknown' },
        restoreValidation: { lastRunAt: null, status: restoreStatus },
        source: 'prometheus_textfile',
      };
    }

    return {
      generatedAt: now.toISOString(),
      overall: 'unknown',
      postgres: { lastSuccessAt: null, status: 'unknown' },
      clickhouse: { lastSuccessAt: null, status: 'unknown' },
      offsite: { lastSyncAt: null, status: 'unknown' },
      restoreValidation: { lastRunAt: null, status: 'unknown' },
      source: 'none',
    };
  }

  private normalizeResilience(
    parsed: Partial<ResilienceStatusDto>,
    now: Date,
    source: ResilienceStatusDto['source'],
  ): ResilienceStatusDto {
    const overall = parsed.overall ?? 'unknown';
    return {
      generatedAt: parsed.generatedAt ?? now.toISOString(),
      overall,
      postgres: parsed.postgres ?? { lastSuccessAt: null, status: 'unknown' },
      clickhouse: parsed.clickhouse ?? { lastSuccessAt: null, status: 'unknown' },
      offsite: parsed.offsite ?? { lastSyncAt: null, status: 'unknown' },
      restoreValidation: parsed.restoreValidation ?? { lastRunAt: null, status: 'unknown' },
      source,
    };
  }

  private readPrometheusGauge(filePath: string, metricName: string): number | null {
    try {
      if (!fs.existsSync(filePath)) return null;
      const content = fs.readFileSync(filePath, 'utf8');
      const line = content
        .split('\n')
        .find((l) => l.startsWith(metricName) && !l.startsWith('#'));
      if (!line) return null;
      const value = Number.parseFloat(line.split(/\s+/).pop() ?? '');
      return Number.isFinite(value) ? value : null;
    } catch {
      return null;
    }
  }

  private backupAgeStatus(ageMs: number): 'ok' | 'stale' | 'failed' {
    if (ageMs <= BACKUP_OK_MAX_AGE_MS) return 'ok';
    if (ageMs <= BACKUP_CRITICAL_MAX_AGE_MS) return 'stale';
    return 'failed';
  }
}

@Injectable()
export class PlatformConnectivitySummaryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly platformAdmin: PlatformAdminService,
  ) {}

  async getPlatformSummary(
    platformHealthOverride?:
      | Awaited<ReturnType<PlatformAdminService['getPlatformHealth']>>
      | Awaited<ReturnType<PlatformAdminService['composePlatformHealthSnapshot']>>
      | null,
  ): Promise<import('./platform-dashboard.types').ConnectivityPlatformSummaryDto> {
    const now = Date.now();
    const { resolveTelemetryFreshness } = await import(
      '../vehicles/telemetry-freshness.resolver'
    );

    const vehiclesPromise = this.prisma.vehicle.findMany({
      where: { dimoVehicle: { isNot: null } },
      select: {
        latestState: { select: { lastSeenAt: true, updatedAt: true } },
        dimoVehicle: { select: { lastSignal: true } },
      },
    });

    const [vehicles, platformHealth] = await Promise.all([
      vehiclesPromise,
      platformHealthOverride !== undefined
        ? platformHealthOverride
        : this.platformAdmin.getPlatformHealth(),
    ]);

    const freshness = {
      live: 0,
      standby: 0,
      signal_delayed: 0,
      offline: 0,
      no_signal: 0,
    };

    for (const v of vehicles) {
      const resolved = resolveTelemetryFreshness(
        {
          lastSignal: v.dimoVehicle?.lastSignal ?? null,
          latestStateUpdatedAt: v.latestState?.lastSeenAt ?? v.latestState?.updatedAt ?? null,
        },
        now,
      );
      freshness[resolved.freshness] += 1;
    }

    const dimo = platformHealth?.integrations?.dimo;
    const tokenHealth = dimo?.tokenHealth as { developer?: { status?: string } } | undefined;
    const tokenHealthStatus = mapDimoDeveloperTokenStatus(
      tokenHealth?.developer?.status as
        | 'VALID'
        | 'EXPIRED'
        | 'ERROR'
        | 'NEVER_ACQUIRED'
        | undefined,
    );

    return {
      generatedAt: new Date(now).toISOString(),
      dimoLinkedVehicles: vehicles.length,
      providerScope: 'DIMO_LINKED_ONLY' as const,
      freshness,
      platform: {
        dimoTotal: dimo?.total ?? null,
        dimoConnected: dimo?.connected ?? null,
        dimoDisconnected: dimo?.disconnected ?? null,
        pollErrorRatePercent:
          typeof platformHealth?.monitoring?.errorRatePercent === 'number'
            ? platformHealth.monitoring.errorRatePercent
            : null,
        tokenHealthStatus,
      },
    };
  }
}

@Injectable()
export class PlatformDashboardService implements OnModuleInit {
  private readonly logger = new Logger(PlatformDashboardService.name);
  private p2b3: MasterDashboardP2b3RuntimeConfig;

  private static readonly HIGH_VALUE_ENTITIES = new Set([
    'ORGANIZATION',
    'SUBSCRIPTION',
    'INTEGRATION',
    'DIMO_VEHICLE',
    'ADMIN_OPERATION',
    'ROLE',
    'SETTINGS',
  ]);

  constructor(
    private readonly prisma: PrismaService,
    private readonly platformAdmin: PlatformAdminService,
    private readonly billingAdmin: BillingAdminService,
    private readonly supportService: SupportService,
    private readonly resilienceStatus: PlatformResilienceStatusService,
    private readonly connectivitySummary: PlatformConnectivitySummaryService,
    private readonly readModelComposer: MasterDashboardReadModelComposer,
    private readonly config: ConfigService,
  ) {
    const loaded = this.config.get<MasterDashboardP2b3RuntimeConfig>('masterDashboardP2b3');
    if (!loaded) {
      throw new Error('masterDashboardP2b3 Nest configuration is missing (register master-dashboard-p2b3.config)');
    }
    assertMasterDashboardP2b3Budgets(loaded.budgets);
    assertMasterDashboardP3PerfAgainstP2b3Deadlines(loaded.budgets);
    if (!Number.isFinite(loaded.maxInFlightPerDependency) || loaded.maxInFlightPerDependency < 1) {
      throw new Error('masterDashboardP2b3 maxInFlightPerDependency must be a positive integer');
    }
    this.p2b3 = loaded;
  }

  onModuleInit(): void {
    configureDashboardDependencyAdmission(this.p2b3.maxInFlightPerDependency);
  }

  private budgets(): MasterDashboardP2b3Budget {
    return this.p2b3.budgets;
  }

  /** P3-PR2 delegate-only entry: V2 envelope preview without mutating legacy operational dashboard. */
  previewMasterDashboardV2Envelope(
    options?: import('./master-dashboard-read-model/master-dashboard-read-model.composer').MasterDashboardComposeEnvelopeOptions,
  ): Promise<MasterDashboardV2ReadModelEnvelope> {
    return this.readModelComposer.composeEnvelope(options);
  }

  async getOperationalDashboard(): Promise<import('./platform-dashboard.types').DashboardOperationalDto> {
    const budgets = this.budgets();
    const composer = createComposerDeadline(budgets.DASHBOARD_COMPOSER_TIMEOUT_MS);
    return withComposerCallerDeadline(
      'dashboardComposer',
      budgets.DASHBOARD_COMPOSER_TIMEOUT_MS,
      () => this.composeOperationalDashboard(composer, budgets),
      { composer },
    );
  }

  private async composeOperationalDashboard(
    composer: ComposerDeadlineContext,
    budgets: MasterDashboardP2b3Budget,
  ): Promise<import('./platform-dashboard.types').DashboardOperationalDto> {
    const generatedAt = new Date().toISOString();
    const correlationId = createMasterDashboardCorrelationId();
    const moduleErrors: Partial<Record<string, string>> = {};
    const recordModuleError = (dependency: string, err: unknown) => {
      moduleErrors[dependency] = moduleErrorFromDependencyFailure(err, {
        dependency,
        correlationId,
        logger: this.logger,
      });
    };

    const resilience = this.resilienceStatus.getResilienceStatus();

    type PlatformHealthValue = Awaited<ReturnType<PlatformAdminService['composePlatformHealthSnapshot']>>;
    let platformHealthForComposition: PlatformHealthValue | null = null;

    const platformHealthBudgetMs = composer.childBudgetMs(budgets.PLATFORM_HEALTH_TIMEOUT_MS);
    const platformHealthPromise: Promise<PlatformHealthValue | null> = withCallerDeadline(
      'platformHealth',
      platformHealthBudgetMs,
      () => this.platformAdmin.composePlatformHealthSnapshot(),
      { composer },
    )
      .then((value) => {
        platformHealthForComposition = value;
        return value;
      })
      .catch((err: unknown) => {
        recordModuleError('platformHealth', err);
        return null;
      });

    const dependencyCall = <T>(dependency: string, work: () => Promise<T>) =>
      withCallerDeadline(dependency, composer.childBudgetMs(budgets.DEPENDENCY_TIMEOUT_MS), work, {
        composer,
      });

    const connectivityPromise = (async () => {
      await platformHealthPromise;
      return withCallerDeadline(
        'connectivity',
        composer.childBudgetMs(budgets.DEPENDENCY_TIMEOUT_MS),
        () => this.connectivitySummary.getPlatformSummary(platformHealthForComposition),
        { composer },
      );
    })();

    const [
      billingResult,
      supportResult,
      activityResult,
      businessResult,
      orgAttentionResult,
      connectivityResult,
    ] = await Promise.allSettled([
      dependencyCall('billing', () => this.billingAdmin.getOverview()),
      dependencyCall('support', () => this.loadSupportSnapshot()),
      dependencyCall('activity', () => this.loadActivityHighlights()),
      dependencyCall('businessContext', () => this.loadBusinessContext()),
      dependencyCall('organizationsAttention', () => this.loadOrganizationsAttention()),
      connectivityPromise,
    ]);

    const platformHealth = (await platformHealthPromise) ?? platformHealthForComposition;

    const billing = billingResult.status === 'fulfilled' ? billingResult.value : null;
    if (billingResult.status === 'rejected') {
      recordModuleError('billing', billingResult.reason);
    }

    const connectivity = connectivityResult.status === 'fulfilled' ? connectivityResult.value : null;
    if (connectivityResult.status === 'rejected') {
      recordModuleError('connectivity', connectivityResult.reason);
    }

    const support = supportResult.status === 'fulfilled' ? supportResult.value : null;
    if (supportResult.status === 'rejected') {
      recordModuleError('support', supportResult.reason);
    }

    const activity = activityResult.status === 'fulfilled' ? activityResult.value : [];
    if (activityResult.status === 'rejected') {
      recordModuleError('activity', activityResult.reason);
    }

    const businessContext =
      businessResult.status === 'fulfilled' ? businessResult.value : null;
    if (businessResult.status === 'rejected') {
      recordModuleError('businessContext', businessResult.reason);
    }

    const organizationsAttention =
      orgAttentionResult.status === 'fulfilled' ? orgAttentionResult.value : [];
    if (orgAttentionResult.status === 'rejected') {
      recordModuleError('organizationsAttention', orgAttentionResult.reason);
    }

    const platformHealthForIncidents = platformHealthSnapshotForIncidentComposition(
      platformHealth as Record<string, unknown> | null,
    );

    const { domainStatus } = computeDomainStatus({
      platformHealth,
      billing,
      resilience,
      supportOpenTickets: support?.openTickets ?? null,
      moduleErrors,
    });

    const incidents = buildDashboardIncidents({
      platformHealth: platformHealthForIncidents as PlatformHealthValue | null,
      billing,
      resilience,
      supportCriticalOpen: support?.criticalOpen ?? 0,
      evaluatedAt: generatedAt,
    });

    const affectedOrgIds = new Set<string>();
    for (const org of organizationsAttention) {
      affectedOrgIds.add(org.organizationId);
    }

    const severityRank: Record<DashboardIncidentSeverity, number> = {
      critical: 0,
      warning: 1,
      info: 2,
    };
    const highestSeverity =
      incidents.length > 0
        ? incidents.reduce<DashboardIncidentSeverity | null>((best, cur) => {
            if (!best) return cur.severity;
            return severityRank[cur.severity] < severityRank[best] ? cur.severity : best;
          }, null)
        : null;

    const qm = platformHealth?.queueMonitoring as
      | { availability?: string; observedAt?: string; scope?: string }
      | undefined;

    const canonicalEval = platformHealth?.statusEvaluation as
      | {
          aggregate?: string;
          overall?: import('./platform-dashboard.types').DashboardOverallStatus;
          coverage?: string;
          evaluatedAt?: string;
        }
      | undefined;

    const overallStatus: import('./platform-dashboard.types').DashboardOverallStatus =
      platformHealth?.overallStatus ??
      canonicalEval?.overall ??
      'unknown';

    const lastKnownCritical = incidents.find((i) => i.severity === 'critical');

    const consumerPlatformHealth = platformHealth
      ? projectPlatformHealthForConsumer(platformHealth as unknown as Record<string, unknown>)
      : null;

    return {
      generatedAt,
      correlationId,
      overallStatus,
      incidentSummary: {
        count: incidents.filter((i) => i.severity !== 'info').length,
        highestSeverity,
        affectedOrganizationCount: affectedOrgIds.size,
      },
      domainStatus,
      incidents: incidents.slice(0, 20),
      platformHealth: consumerPlatformHealth,
      billing,
      connectivity,
      resilience,
      organizationsAttention,
      support,
      activity,
      businessContext,
      moduleErrors,
      moduleErrorDetails: buildConsumerModuleErrorDetails(moduleErrors, correlationId),
      observations: {
        snapshotGeneratedAt: generatedAt,
        incidentsEvaluatedAt: generatedAt,
        platformHealthComposedAt: platformHealth?.generatedAt ?? null,
        platformHealthObservedAt: null,
        readinessObservedAt:
          platformHealth != null && !moduleErrors.platformHealth
            ? platformHealth.generatedAt ?? generatedAt
            : null,
        monitoringObservedAt:
          (platformHealth as { observations?: { monitoringObservedAt?: string | null } } | null)
            ?.observations?.monitoringObservedAt ?? null,
        alertsObservedAt:
          platformHealth != null && !moduleErrors.platformHealth
            ? (() => {
                const crit = (platformHealth.alerts as Array<{ lastSeen?: string }> | undefined)?.filter(
                  (a) => (a as { severity?: string }).severity === 'critical',
                );
                if (!crit?.length) return null;
                const seen = crit
                  .map((a) => a.lastSeen)
                  .filter((t): t is string => typeof t === 'string' && t.length > 0);
                return seen.length ? seen.reduce((max, t) => (t > max ? t : max)) : null;
              })()
            : null,
        queueObservedAt: qm?.observedAt ?? null,
        readinessCollectedInComposition: platformHealth != null && !moduleErrors.platformHealth,
        monitoringHistoricalWindowQueriedInComposition:
          (platformHealth as { observations?: { monitoringHistoricalWindowQueriedInComposition?: boolean } } | null)
            ?.observations?.monitoringHistoricalWindowQueriedInComposition ??
          (platformHealth != null && !moduleErrors.platformHealth),
        monitoringCollectedInComposition:
          (platformHealth as { observations?: { monitoringCollectedInComposition?: boolean } } | null)
            ?.observations?.monitoringCollectedInComposition === true,
        alertsLiveCompositionFetch: platformHealth != null && !moduleErrors.platformHealth,
        incidentsListComplete: incidents.length <= 20,
        clientMustNotTreatGeneratedAtAsSourceObservation: true,
      },
      statusEvaluation: canonicalEval
        ? {
            aggregate: (canonicalEval.aggregate ?? 'UNKNOWN') as
              | 'HEALTHY'
              | 'DEGRADED'
              | 'CRITICAL'
              | 'UNKNOWN',
            overall: overallStatus,
            coverage: (canonicalEval.coverage ?? 'UNKNOWN') as string,
            evaluatedAt: canonicalEval.evaluatedAt ?? platformHealth?.generatedAt ?? generatedAt,
          }
        : {
            aggregate: 'UNKNOWN',
            overall: overallStatus,
            coverage: 'UNKNOWN',
            evaluatedAt: generatedAt,
          },
      lastKnownCritical: (() => {
        if (!lastKnownCritical) return null;
        if (lastKnownCritical.onsetAuthoritative !== true) return null;
        const observedAt = lastKnownCritical.lastSeen ?? null;
        if (!observedAt) return null;
        return {
          summary: lastKnownCritical.summary,
          affectedComponent: lastKnownCritical.affectedComponent,
          observedAt,
          uncertain: overallStatus !== 'critical',
        };
      })(),
    };
  }

  private async loadSupportSnapshot(): Promise<
    import('./platform-dashboard.types').DashboardSupportSnapshotDto
  > {
    const [stats, newest] = await Promise.all([
      this.supportService.getStats(),
      this.supportService.getNewest(3),
    ]);
    const openTickets = stats.totalOpen ?? stats.unresolved ?? 0;
    return {
      openTickets,
      criticalOpen: stats.criticalOpen ?? 0,
      newest: newest.map((t) => ({
        id: t.id,
        ticketNumber: t.ticketNumber,
        subject: t.subject,
        status: t.status,
        priority: t.priority,
        reporterName: t.reporterName ?? null,
        reporterEmail: t.reporterEmail ?? null,
        organizationName: null,
        lastActivityAt: t.lastActivityAt ?? null,
        createdAt: String(t.createdAt),
      })),
    };
  }

  private async loadActivityHighlights(): Promise<
    import('./platform-dashboard.types').DashboardActivityHighlightDto[]
  > {
    const logs = await this.prisma.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 40,
      include: {
        organization: { select: { id: true, companyName: true } },
      },
    });

    return logs
      .filter(
        (log) =>
          PlatformDashboardService.HIGH_VALUE_ENTITIES.has(log.entity) ||
          log.action === 'DELETE' ||
          log.action === 'PRUNE',
      )
      .slice(0, 8)
      .map((log) => {
        let drilldownView = 'security-access';
        let drilldownParams: Record<string, string> = { securityAccess: 'audit', auditId: log.id };
        if (log.entity === 'ORGANIZATION' && log.organizationId) {
          drilldownView = 'organizations';
          drilldownParams = { orgId: log.organizationId };
        } else if (log.entity === 'SUBSCRIPTION') {
          drilldownView = 'billing';
          drilldownParams = { masterBilling: 'subscriptions' };
        }
        return {
          id: log.id,
          action: log.action,
          entity: log.entity,
          entityId: log.entityId,
          description: log.description,
          organizationId: log.organizationId,
          organizationName: log.organization?.companyName ?? null,
          createdAt: log.createdAt.toISOString(),
          drilldownView,
          drilldownParams,
        };
      });
  }

  private async loadBusinessContext(): Promise<
    import('./platform-dashboard.types').DashboardBusinessContextDto
  > {
    const [activeOrganizations, totalUsers, totalProspects, billing] = await Promise.all([
      this.prisma.organization.count({ where: { status: OrganizationStatus.ACTIVE } }),
      this.prisma.user.count(),
      this.prisma.prospect.count(),
      this.billingAdmin.getOverview(),
    ]);
    return {
      activeOrganizations,
      totalUsers,
      totalProspects,
      mrr: billing.mrrIncomplete ? null : billing.mrr,
      mrrIncomplete: billing.mrrIncomplete ?? false,
      mrrIncompleteReason: billing.mrrIncompleteReason ?? null,
    };
  }

  private async loadOrganizationsAttention(): Promise<
    import('./platform-dashboard.types').OrganizationAttentionDto[]
  > {
    const pastDue = await this.prisma.billingSubscription.findMany({
      where: { status: BillingStatus.PAST_DUE },
      select: {
        organization: { select: { id: true, companyName: true } },
      },
      take: 20,
    });

    const openDrifts = await this.prisma.billingReconciliationDrift.findMany({
      where: { resolvedAt: null },
      select: {
        organization: { select: { id: true, companyName: true } },
      },
      take: 20,
    });

    const map = new Map<string, import('./platform-dashboard.types').OrganizationAttentionDto>();

    const upsert = (
      org: { id: string; companyName: string },
      reason: string,
      severity: 'critical' | 'warning',
    ) => {
      const existing = map.get(org.id);
      if (existing) {
        if (!existing.reasons.includes(reason)) existing.reasons.push(reason);
        if (severity === 'critical') existing.severity = 'critical';
        return;
      }
      map.set(org.id, {
        organizationId: org.id,
        organizationName: org.companyName,
        reasons: [reason],
        severity,
        drilldownView: 'billing',
        drilldownParams: { masterBilling: 'organizations', orgId: org.id },
      });
    };

    for (const row of pastDue) {
      if (row.organization) upsert(row.organization, 'PAST_DUE', 'warning');
    }
    for (const row of openDrifts) {
      if (row.organization) upsert(row.organization, 'RECONCILIATION_DRIFT', 'critical');
    }

    const missingPmOrgs = await this.prisma.organization.findMany({
      where: {
        status: OrganizationStatus.ACTIVE,
        subscriptions: {
          some: { status: { in: [BillingStatus.ACTIVE, BillingStatus.TRIALING] } },
        },
        billingPaymentMethods: { none: { isDefault: true } },
      },
      select: { id: true, companyName: true },
      take: 20,
    });
    for (const org of missingPmOrgs) {
      upsert(org, 'PAYMENT_METHOD_MISSING', 'warning');
    }

    return Array.from(map.values())
      .sort((a, b) => (a.severity === 'critical' ? -1 : 1))
      .slice(0, 8);
  }
}
