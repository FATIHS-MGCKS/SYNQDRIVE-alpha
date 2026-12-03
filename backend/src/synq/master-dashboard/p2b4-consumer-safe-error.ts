/**
 * P2B.4 — structural consumer-safe error projection (OD-P2B-07/08).
 * Fail-closed classifications; regex is supplementary only.
 */
import { createHash, randomUUID } from 'crypto';
import { Logger } from '@nestjs/common';
import {
  CONSUMER_PLATFORM_ALERT_SEVERITIES,
  CONSUMER_QUEUE_MONITORING_REASONS,
  DASHBOARD_COMPOSER_DEPENDENCY_KEYS,
  MASTER_DASHBOARD_CONSUMER_ERROR_CODES,
  MASTER_DASHBOARD_CONSUMER_OBSERVABILITY_ACCESS_CLASS,
  MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS,
  type DashboardComposerDependencyKey,
  type MasterDashboardConsumerErrorCode,
  type MasterDashboardConsumerModuleErrorDto,
  type MasterDashboardConsumerObservabilityDto,
  isDashboardComposerDependencyKey,
  isValidMasterDashboardCorrelationId,
  legacyMarkerToConsumerCode,
} from './consumer-safe-error-contract';
import { P2B3_CALLER_DEADLINE_MARKER, OperationalDependencyDeadlineError } from './p2b3-caller-deadline-error';
import { OperationalDependencyAdmissionError, P2B3_ADMISSION_BUSY_MARKER } from './p2b3-dependency-admission';
import {
  CONSUMER_AFFECTED_COMPONENTS,
  CONSUMER_ALERT_SUMMARY_BY_TITLE,
  CONSUMER_DIMO_DEVELOPER_TOKEN_STATUS,
  CONSUMER_MONITORING_SYSTEM_HEALTH,
  CONSUMER_POLL_FAILURE_JOB_TYPES,
  CONSUMER_QUEUE_NAME_SET,
  CONSUMER_READINESS_CHECK_KEYS,
  normalizeConsumerAlertTitle,
} from './p2b4-platform-health-consumer-contract';
import {
  CONSUMER_PLATFORM_OPS_SEVERITIES,
  mapConsumerOpsComponent,
  resolveConsumerOpsAlertIdentity,
} from './p2b4-platform-ops-consumer-contract';

const FORBIDDEN_SUBSTRINGS = [
  'password',
  'secret',
  'bearer ',
  'postgresql://',
  'postgres://',
  'redis://',
  'mongodb://',
  'ssh ',
  'root@',
  '.hstgr.',
  'srv1374778',
  '127.0.0.1:',
  'localhost:',
  'prisma',
  'stack',
  ' at ',
  'SELECT ',
  'INSERT ',
  'UPDATE ',
  'DELETE FROM ',
] as const;

/** Request-scoped identifier — never derive from composition timestamps (concurrent ms collision). */
export function createMasterDashboardCorrelationId(): string {
  const id = randomUUID().replace(/-/g, '').slice(0, 16);
  if (!isValidMasterDashboardCorrelationId(id)) {
    throw new Error('invalid_master_dashboard_correlation_id');
  }
  return id;
}

export function createMasterDashboardCorrelationIdFromRequestSeed(seed: string): string {
  const id = createHash('sha256').update(seed).digest('hex').slice(0, 16);
  if (!isValidMasterDashboardCorrelationId(id)) {
    throw new Error('invalid_master_dashboard_correlation_id');
  }
  return id;
}

export interface ClassifiedDashboardDependencyFailure {
  code: MasterDashboardConsumerErrorCode;
  legacyMarker: string;
}

export function classifyDashboardDependencyFailure(err: unknown): ClassifiedDashboardDependencyFailure {
  if (err instanceof OperationalDependencyDeadlineError) {
    return { code: 'dependency_timeout', legacyMarker: P2B3_CALLER_DEADLINE_MARKER };
  }
  if (err instanceof OperationalDependencyAdmissionError) {
    return { code: 'dependency_admission_unavailable', legacyMarker: P2B3_ADMISSION_BUSY_MARKER };
  }
  if (err instanceof Error && err.name === 'AbortError') {
    return {
      code: 'dependency_cancelled',
      legacyMarker: MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS.DEPENDENCY_UNAVAILABLE,
    };
  }
  return {
    code: 'dependency_unavailable',
    legacyMarker: MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS.DEPENDENCY_UNAVAILABLE,
  };
}

export function moduleErrorFromDependencyFailure(
  err: unknown,
  options?: {
    dependency?: string;
    correlationId?: string;
    logger?: Logger;
  },
): string {
  const classified = classifyDashboardDependencyFailure(err);
  if (options?.logger && options.dependency && options.correlationId) {
    if (!isDashboardComposerDependencyKey(options.dependency)) {
      throw new Error('invalid_dashboard_composer_dependency_key');
    }
    if (!isValidMasterDashboardCorrelationId(options.correlationId)) {
      throw new Error('invalid_master_dashboard_correlation_id');
    }
    logSanitizedConsumerDiagnostic(options.logger, {
      correlationId: options.correlationId,
      dependency: options.dependency,
      code: classified.code,
    });
  }
  return classified.legacyMarker;
}

export interface SanitizedConsumerDiagnosticLog {
  correlationId: string;
  dependency: DashboardComposerDependencyKey;
  code: MasterDashboardConsumerErrorCode;
}

export function logSanitizedConsumerDiagnostic(logger: Logger, entry: SanitizedConsumerDiagnosticLog): void {
  if (!isValidMasterDashboardCorrelationId(entry.correlationId)) {
    throw new Error('invalid_master_dashboard_correlation_id');
  }
  if (!isDashboardComposerDependencyKey(entry.dependency)) {
    throw new Error('invalid_dashboard_composer_dependency_key');
  }
  assertConsumerErrorCodeAllowed(entry.code);
  logger.warn(
    JSON.stringify({
      event: 'master_dashboard_consumer_diagnostic',
      correlationId: entry.correlationId,
      dependency: entry.dependency,
      code: entry.code,
    }),
  );
}

export function buildConsumerModuleErrorDetails(
  moduleErrors: Partial<Record<string, string>>,
  correlationId: string,
): Partial<Record<DashboardComposerDependencyKey, MasterDashboardConsumerModuleErrorDto>> {
  if (!isValidMasterDashboardCorrelationId(correlationId)) {
    throw new Error('invalid_master_dashboard_correlation_id');
  }
  const out: Partial<Record<DashboardComposerDependencyKey, MasterDashboardConsumerModuleErrorDto>> = {};
  for (const dependency of DASHBOARD_COMPOSER_DEPENDENCY_KEYS) {
    const marker = moduleErrors[dependency];
    if (!marker) continue;
    out[dependency] = {
      dependency,
      correlationId,
      code: legacyMarkerToConsumerCode(marker),
    };
  }
  return out;
}

export function projectConsumerObservabilityBlock(input: {
  metricsConfigured: boolean;
  grafanaConfigured: boolean;
  prometheusConfigured: boolean;
  alertmanagerConfigured: boolean;
}): MasterDashboardConsumerObservabilityDto {
  return {
    metricsConfigured: Boolean(input.metricsConfigured),
    accessClass: 'restricted_operational_runbook',
    grafanaConfigured: Boolean(input.grafanaConfigured),
    prometheusConfigured: Boolean(input.prometheusConfigured),
    alertmanagerConfigured: Boolean(input.alertmanagerConfigured),
  };
}

const OVERALL_STATUS = ['healthy', 'warning', 'critical', 'unknown'] as const;
const QUEUE_AVAILABILITY = ['observed', 'unavailable', 'workers_not_enabled', 'partial'] as const;
const QUEUE_SCOPE = ['replica', 'platform'] as const;
const QUEUE_ROW_STATUS = ['healthy', 'warning', 'critical', 'idle', 'unavailable'] as const;
const QUEUE_OBSERVATION = ['observed', 'unavailable'] as const;
const READINESS_STATUS = ['ok', 'degraded'] as const;
const DEP_CHECK_STATUS = ['ok', 'error'] as const;
const OPERATIONAL_HEALTH_STATES = [
  'HEALTHY',
  'DEGRADED',
  'CRITICAL',
  'UNKNOWN',
  'NOT_CONFIGURED',
  'NOT_APPLICABLE',
] as const;
const OPERATIONAL_COVERAGE = ['COMPLETE', 'INCOMPLETE', 'NONE', 'UNKNOWN'] as const;

function asMember<T extends readonly string[]>(value: unknown, allowed: T): T[number] | null {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T[number]) : null;
}

function finiteNumberOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function isoTimestampOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return Number.isFinite(Date.parse(value)) ? value : null;
}

function projectReadinessForConsumer(
  readiness: unknown,
): { status: 'ok' | 'degraded'; checks: Record<string, { status: 'ok' | 'error'; responseMs?: number }> } | null {
  if (!readiness || typeof readiness !== 'object') return null;
  const raw = readiness as Record<string, unknown>;
  const status = asMember(raw.status, READINESS_STATUS);
  if (!status) return null;
  const checksIn = raw.checks;
  const checks: Record<string, { status: 'ok' | 'error'; responseMs?: number }> = {};
  if (checksIn && typeof checksIn === 'object') {
    for (const key of CONSUMER_READINESS_CHECK_KEYS) {
      const entry = (checksIn as Record<string, unknown>)[key];
      if (!entry || typeof entry !== 'object') continue;
      const checkStatus = asMember((entry as Record<string, unknown>).status, DEP_CHECK_STATUS);
      if (!checkStatus) continue;
      const responseMs = finiteNumberOrNull((entry as Record<string, unknown>).responseMs);
      checks[key] = responseMs != null ? { status: checkStatus, responseMs } : { status: checkStatus };
    }
  }
  return { status, checks };
}

function projectMonitoringForConsumer(monitoring: unknown): Record<string, number | string> | null {
  if (!monitoring || typeof monitoring !== 'object') return null;
  const raw = monitoring as Record<string, unknown>;
  const out: Record<string, number | string> = {};
  const errorRatePercent = finiteNumberOrNull(raw.errorRatePercent);
  if (errorRatePercent != null) out.errorRatePercent = errorRatePercent;
  const unhealthyWorkers = finiteNumberOrNull(raw.unhealthyWorkers);
  if (unhealthyWorkers != null) out.unhealthyWorkers = unhealthyWorkers;
  const systemHealth = asMember(raw.systemHealth, CONSUMER_MONITORING_SYSTEM_HEALTH);
  if (systemHealth) out.systemHealth = systemHealth;
  return Object.keys(out).length ? out : {};
}

function projectQueueRowForConsumer(row: unknown): ConsumerPlatformHealthQueueDto | null {
  if (!row || typeof row !== 'object') return null;
  const raw = row as Record<string, unknown>;
  const queue = typeof raw.queue === 'string' && CONSUMER_QUEUE_NAME_SET.has(raw.queue) ? raw.queue : null;
  if (!queue) return null;
  const status = asMember(raw.status, QUEUE_ROW_STATUS);
  const observation = asMember(raw.observation, QUEUE_OBSERVATION);
  if (!status || !observation) return null;
  return {
    queue,
    waiting: finiteNumberOrNull(raw.waiting),
    active: finiteNumberOrNull(raw.active),
    delayed: finiteNumberOrNull(raw.delayed),
    failed: finiteNumberOrNull(raw.failed),
    completed: finiteNumberOrNull(raw.completed),
    paused: finiteNumberOrNull(raw.paused),
    status,
    observation,
  };
}

function projectQueueMonitoringForConsumer(
  queueMonitoring: unknown,
): Record<string, unknown> | null {
  if (!queueMonitoring || typeof queueMonitoring !== 'object') return null;
  const raw = queueMonitoring as Record<string, unknown>;
  const availability = asMember(raw.availability, QUEUE_AVAILABILITY);
  const scope = asMember(raw.scope, QUEUE_SCOPE);
  const observedAt = isoTimestampOrNull(raw.observedAt);
  if (!availability || !scope || !observedAt) return null;
  const reasonRaw = raw.reason;
  const reason =
    typeof reasonRaw === 'string' && (CONSUMER_QUEUE_MONITORING_REASONS as readonly string[]).includes(reasonRaw)
      ? reasonRaw
      : reasonRaw != null
        ? 'incomplete_expected_queue_coverage'
        : undefined;
  return reason ? { availability, observedAt, scope, reason } : { availability, observedAt, scope };
}

export function projectConsumerPlatformHealthAlerts(alerts: unknown): ConsumerPlatformHealthAlertDto[] {
  if (!Array.isArray(alerts)) return [];
  return (alerts as Array<Record<string, unknown>>)
    .map((alert) => projectPlatformHealthAlertForConsumer(alert))
    .filter((alert): alert is ConsumerPlatformHealthAlertDto => alert != null);
}

export function platformHealthSnapshotForIncidentComposition(
  snapshot: Record<string, unknown> | null,
): Record<string, unknown> | null {
  if (!snapshot) return null;
  return {
    ...snapshot,
    alerts: projectConsumerPlatformHealthAlerts(snapshot.alerts),
  };
}

export function buildAlertIncidentSourceKey(rawTitle: string, normalizedTitle: string): string {
  if (rawTitle.startsWith('Poll failure:')) {
    const job = rawTitle.slice('Poll failure:'.length).trim();
    const fingerprint = createHash('sha256').update(job).digest('hex').slice(0, 8);
    if ((CONSUMER_POLL_FAILURE_JOB_TYPES as readonly string[]).includes(job)) {
      return `poll-failure:${job}`;
    }
    return `poll-failure:fp:${fingerprint}`;
  }
  if (rawTitle !== normalizedTitle) {
    return `${normalizedTitle}:${createHash('sha256').update(rawTitle).digest('hex').slice(0, 8)}`;
  }
  return normalizedTitle;
}

function canonicalProjectedPollFailureSourceKey(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const knownJob = (CONSUMER_POLL_FAILURE_JOB_TYPES as readonly string[]).find(
    (job) => value === `poll-failure:${job}`,
  );
  if (knownJob) return value;
  return /^poll-failure:fp:[a-f0-9]{8}$/.test(value) ? value : null;
}

function resolveAlertIncidentSourceKey(
  alert: Record<string, unknown>,
  rawTitle: string,
  normalizedTitle: string,
): string {
  if (rawTitle.startsWith('Poll failure:')) {
    return buildAlertIncidentSourceKey(rawTitle, normalizedTitle);
  }
  if (normalizedTitle === 'Poll failure') {
    const projectedKey = canonicalProjectedPollFailureSourceKey(alert.incidentSourceKey);
    if (projectedKey) return projectedKey;
  }
  return buildAlertIncidentSourceKey(rawTitle, normalizedTitle);
}

function projectPlatformHealthAlertForConsumer(
  alert: Record<string, unknown>,
): ConsumerPlatformHealthAlertDto | null {
  const severity = asMember(alert.severity, CONSUMER_PLATFORM_ALERT_SEVERITIES);
  if (!severity) return null;
  const rawTitle = typeof alert.title === 'string' ? alert.title : '';
  const normalizedTitle = normalizeConsumerAlertTitle(rawTitle);
  if (!normalizedTitle) return null;
  const summary = CONSUMER_ALERT_SUMMARY_BY_TITLE[normalizedTitle];
  const incidentSourceKey = resolveAlertIncidentSourceKey(alert, rawTitle, normalizedTitle);
  const affectedRaw =
    typeof alert.affectedComponent === 'string' &&
    (CONSUMER_AFFECTED_COMPONENTS as readonly string[]).includes(alert.affectedComponent)
      ? alert.affectedComponent
      : normalizedTitle === 'Poll failure'
        ? 'Polling'
        : undefined;
  const firstSeen = isoTimestampOrNull(alert.firstSeen);
  const lastSeen = isoTimestampOrNull(alert.lastSeen);
  if (!firstSeen || !lastSeen) return null;
  return {
    severity,
    title: normalizedTitle,
    summary,
    incidentSourceKey,
    ...(affectedRaw ? { affectedComponent: affectedRaw } : {}),
    firstSeen,
    lastSeen,
  };
}

export function projectConsumerPlatformOpsAlertGroup(input: {
  id: string;
  sourceAlertname: string;
  sourceComponent: string;
  severity: string;
  count: number;
  affectedResources: string;
  firstSeen: string;
  lastSeen: string;
  source: 'alertmanager' | 'derived';
  silenced?: boolean;
  pending?: boolean;
  deliveryStatus?: string | null;
}) {
  const severity = asMember(input.severity.toLowerCase(), CONSUMER_PLATFORM_OPS_SEVERITIES);
  if (!severity) return null;
  const identity = resolveConsumerOpsAlertIdentity(input.sourceAlertname);
  const component = identity.component ?? mapConsumerOpsComponent(input.sourceComponent);
  const group = {
    id: input.id,
    alertname: identity.alertname,
    severity,
    component,
    count: input.count,
    affectedResources: input.affectedResources,
    firstSeen: input.firstSeen,
    lastSeen: input.lastSeen,
    summary: identity.summary,
    source: input.source,
    silenced: input.silenced,
    pending: input.pending,
    deliveryStatus: input.deliveryStatus ?? null,
  };
  assertConsumerPayloadHasNoForbiddenSubstrings(JSON.stringify(group));
  return group;
}

function projectStatusEvaluationForConsumer(statusEvaluation: unknown): Record<string, unknown> | null {
  if (!statusEvaluation || typeof statusEvaluation !== 'object') return null;
  const raw = statusEvaluation as Record<string, unknown>;
  const aggregate = asMember(raw.aggregate, OPERATIONAL_HEALTH_STATES);
  const overall = asMember(raw.overall, OVERALL_STATUS);
  const coverage = asMember(raw.coverage, OPERATIONAL_COVERAGE);
  const evaluatedAt = isoTimestampOrNull(raw.evaluatedAt);
  if (!aggregate || !overall || !coverage || !evaluatedAt) return null;
  return { aggregate, overall, coverage, evaluatedAt };
}

function projectDimoIntegrationsForConsumer(integrations: unknown): Record<string, unknown> | null {
  if (!integrations || typeof integrations !== 'object') return null;
  const dimo = (integrations as Record<string, unknown>).dimo;
  if (!dimo || typeof dimo !== 'object') return null;
  const raw = dimo as Record<string, unknown>;
  const total = finiteNumberOrNull(raw.total);
  const connected = finiteNumberOrNull(raw.connected);
  const disconnected = finiteNumberOrNull(raw.disconnected);
  const tokenHealth = raw.tokenHealth as Record<string, unknown> | undefined;
  const developer = tokenHealth?.developer as Record<string, unknown> | undefined;
  const developerStatus = asMember(developer?.status, CONSUMER_DIMO_DEVELOPER_TOKEN_STATUS);
  return {
    dimo: {
      ...(total != null ? { total } : {}),
      ...(connected != null ? { connected } : {}),
      ...(disconnected != null ? { disconnected } : {}),
      ...(developerStatus ? { tokenHealth: { developer: { status: developerStatus } } } : {}),
    },
  };
}

function resolveObservabilityBooleans(observability: Record<string, unknown> | undefined): {
  metricsConfigured: boolean;
  grafanaConfigured: boolean;
  prometheusConfigured: boolean;
  alertmanagerConfigured: boolean;
} {
  if (!observability) {
    return {
      metricsConfigured: false,
      grafanaConfigured: false,
      prometheusConfigured: false,
      alertmanagerConfigured: false,
    };
  }
  const metricsConfigured = Boolean(observability.metricsConfigured);
  const grafanaConfigured = Boolean(
    typeof observability.grafanaConfigured === 'boolean'
      ? observability.grafanaConfigured
      : observability.grafanaUrl,
  );
  const prometheusConfigured = Boolean(
    typeof observability.prometheusConfigured === 'boolean'
      ? observability.prometheusConfigured
      : observability.prometheusUrl,
  );
  const alertmanagerConfigured = Boolean(
    typeof observability.alertmanagerConfigured === 'boolean'
      ? observability.alertmanagerConfigured
      : observability.alertmanagerUrl,
  );
  return { metricsConfigured, grafanaConfigured, prometheusConfigured, alertmanagerConfigured };
}

export type ConsumerPlatformHealthQueueRow = {
  queue: string;
  waiting: number | null;
  active: number | null;
  delayed: number | null;
  failed: number | null;
  completed: number | null;
  paused: number | null;
  status: string;
  observation: string;
};

export type ConsumerPlatformHealthAlertRow = {
  severity: string;
  title: string;
  summary: string;
  affectedComponent?: string;
  firstSeen: string;
  lastSeen: string;
};

export interface ConsumerPlatformHealthAlertDto {
  severity: string;
  title: string;
  summary: string;
  incidentSourceKey: string;
  affectedComponent?: string;
  firstSeen: string;
  lastSeen: string;
}

export interface ConsumerPlatformHealthQueueDto {
  queue: string;
  waiting: number | null;
  active: number | null;
  delayed: number | null;
  failed: number | null;
  completed: number | null;
  paused: number | null;
  status: string;
  observation: string;
}

export interface ConsumerPlatformHealthDto {
  generatedAt: string;
  overallStatus: string;
  readiness: ReturnType<typeof projectReadinessForConsumer>;
  monitoring: Record<string, unknown> | null;
  alerts: ConsumerPlatformHealthAlertDto[];
  queues: ConsumerPlatformHealthQueueDto[];
  queueMonitoring: ReturnType<typeof projectQueueMonitoringForConsumer>;
  statusEvaluation: ReturnType<typeof projectStatusEvaluationForConsumer>;
  integrations: {
    dimo?: {
      total?: number | null;
      connected?: number | null;
      disconnected?: number | null;
      tokenHealth?: { developer?: { status: string } };
    };
  } | null;
  observability: MasterDashboardConsumerObservabilityDto;
}

export function projectPlatformHealthForConsumer(health: Record<string, unknown>): ConsumerPlatformHealthDto {
  const generatedAt = isoTimestampOrNull(health.generatedAt);
  const overallStatus = asMember(health.overallStatus, OVERALL_STATUS);
  if (!generatedAt || !overallStatus) {
    throw new Error('consumer_platform_health_incomplete_snapshot');
  }

  const observabilityRaw = health.observability as Record<string, unknown> | undefined;
  const projectedObservability = projectConsumerObservabilityBlock(
    resolveObservabilityBooleans(observabilityRaw),
  );

  const alerts = Array.isArray(health.alerts)
    ? (health.alerts as Array<Record<string, unknown>>)
        .map((alert) => projectPlatformHealthAlertForConsumer(alert))
        .filter((alert): alert is ConsumerPlatformHealthAlertDto => alert != null)
    : [];

  const queues = Array.isArray(health.queues)
    ? (health.queues as unknown[])
        .map((row) => projectQueueRowForConsumer(row))
        .filter((row): row is ConsumerPlatformHealthQueueDto => row != null)
    : [];

  return {
    generatedAt,
    overallStatus,
    readiness: projectReadinessForConsumer(health.readiness),
    monitoring: projectMonitoringForConsumer(health.monitoring),
    alerts,
    queues,
    queueMonitoring: projectQueueMonitoringForConsumer(health.queueMonitoring),
    statusEvaluation: projectStatusEvaluationForConsumer(health.statusEvaluation),
    integrations: projectDimoIntegrationsForConsumer(health.integrations),
    observability: projectedObservability,
  };
}

export function containsForbiddenConsumerSubstring(value: string): boolean {
  const lowered = value.toLowerCase();
  return FORBIDDEN_SUBSTRINGS.some((needle) => lowered.includes(needle.toLowerCase()));
}

export function assertConsumerPayloadHasNoForbiddenSubstrings(serialized: string): void {
  if (containsForbiddenConsumerSubstring(serialized)) {
    throw new Error('consumer_payload_forbidden_substring');
  }
  if (/\bat\s+[\w.$/<>]+\s*\(/.test(serialized)) {
    throw new Error('consumer_payload_stack_trace');
  }
}

export function assertConsumerErrorCodeAllowed(code: string): asserts code is MasterDashboardConsumerErrorCode {
  if (!(MASTER_DASHBOARD_CONSUMER_ERROR_CODES as readonly string[]).includes(code)) {
    throw new Error('consumer_error_code_not_allowed');
  }
}