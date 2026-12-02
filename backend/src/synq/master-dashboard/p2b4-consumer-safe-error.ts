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
import { P2B3_ADMISSION_BUSY_MARKER } from './p2b3-deadline';
import { OperationalDependencyAdmissionError } from './p2b3-dependency-admission';
import { mapDimoDeveloperTokenStatus } from '../platform-operational-status/operational-status-contract';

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

const POLL_ALERT_TITLE_PREFIX = 'Poll failure:';

export function createMasterDashboardCorrelationId(seed?: string): string {
  const id = seed
    ? createHash('sha256').update(seed).digest('hex').slice(0, 16)
    : randomUUID().replace(/-/g, '').slice(0, 16);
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
  grafanaUrl?: string | null;
  prometheusUrl?: string | null;
  alertmanagerUrl?: string | null;
}): MasterDashboardConsumerObservabilityDto {
  return {
    metricsConfigured: Boolean(input.metricsConfigured),
    accessClass: 'restricted_operational_runbook',
    grafanaConfigured: Boolean(input.grafanaUrl),
    prometheusConfigured: Boolean(input.prometheusUrl),
    alertmanagerConfigured: Boolean(input.alertmanagerUrl),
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

function sanitizeBoundedConsumerString(
  value: unknown,
  maxLen: number,
  fallback: string,
): string {
  if (typeof value !== 'string' || !value.trim()) return fallback;
  const trimmed = value.trim().slice(0, maxLen);
  if (containsForbiddenConsumerSubstring(trimmed)) {
    return fallback;
  }
  return trimmed;
}

function projectReadinessForConsumer(readiness: unknown): { status: 'ok' | 'degraded'; checks: Record<string, { status: 'ok' | 'error'; responseMs?: number }> } | null {
  if (!readiness || typeof readiness !== 'object') return null;
  const raw = readiness as Record<string, unknown>;
  const status = asMember(raw.status, READINESS_STATUS);
  if (!status) return null;
  const checksIn = raw.checks;
  const checks: Record<string, { status: 'ok' | 'error'; responseMs?: number }> = {};
  if (checksIn && typeof checksIn === 'object') {
    for (const [key, entry] of Object.entries(checksIn as Record<string, unknown>)) {
      if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(key)) continue;
      if (!entry || typeof entry !== 'object') continue;
      const checkStatus = asMember((entry as Record<string, unknown>).status, DEP_CHECK_STATUS);
      if (!checkStatus) continue;
      const responseMs = finiteNumberOrNull((entry as Record<string, unknown>).responseMs);
      checks[key] = responseMs != null ? { status: checkStatus, responseMs } : { status: checkStatus };
    }
  }
  return { status, checks };
}

function projectMonitoringForConsumer(monitoring: unknown): Record<string, number | string | null> | null {
  if (!monitoring || typeof monitoring !== 'object') return null;
  const raw = monitoring as Record<string, unknown>;
  const out: Record<string, number | string | null> = {};
  const errorRatePercent = finiteNumberOrNull(raw.errorRatePercent);
  if (errorRatePercent != null) out.errorRatePercent = errorRatePercent;
  const unhealthyWorkers = finiteNumberOrNull(raw.unhealthyWorkers);
  if (unhealthyWorkers != null) out.unhealthyWorkers = unhealthyWorkers;
  const systemHealth = typeof raw.systemHealth === 'string' && !containsForbiddenConsumerSubstring(raw.systemHealth)
    ? raw.systemHealth.slice(0, 64)
    : null;
  if (systemHealth) out.systemHealth = systemHealth;
  return Object.keys(out).length ? out : {};
}

function projectQueueRowForConsumer(row: unknown): Record<string, unknown> | null {
  if (!row || typeof row !== 'object') return null;
  const raw = row as Record<string, unknown>;
  const queue = typeof raw.queue === 'string' && /^[a-zA-Z0-9_-]+$/.test(raw.queue) ? raw.queue : null;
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

function projectPlatformHealthAlertForConsumer(alert: Record<string, unknown>): Record<string, unknown> {
  const severity = asMember(alert.severity, CONSUMER_PLATFORM_ALERT_SEVERITIES) ?? 'warning';
  const title = sanitizeBoundedConsumerString(alert.title, 160, 'Operational alert');
  let summary = sanitizeBoundedConsumerString(alert.summary, 320, 'Operational alert (details restricted).');
  if (title.startsWith(POLL_ALERT_TITLE_PREFIX)) {
    summary = 'A telemetry poll job failed in the selected window.';
  }
  const affectedComponent =
    typeof alert.affectedComponent === 'string' && /^[A-Za-z0-9 _-]+$/.test(alert.affectedComponent)
      ? alert.affectedComponent.slice(0, 64)
      : undefined;
  const firstSeen = isoTimestampOrNull(alert.firstSeen) ?? new Date(0).toISOString();
  const lastSeen = isoTimestampOrNull(alert.lastSeen) ?? firstSeen;
  return {
    severity,
    title,
    summary,
    ...(affectedComponent ? { affectedComponent } : {}),
    firstSeen,
    lastSeen,
  };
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
  const developerStatus = mapDimoDeveloperTokenStatus(
    developer?.status as 'VALID' | 'EXPIRED' | 'ERROR' | 'NEVER_ACQUIRED' | undefined,
  );
  return {
    dimo: {
      total: total ?? 0,
      connected: connected ?? 0,
      disconnected: disconnected ?? Math.max(0, (total ?? 0) - (connected ?? 0)),
      tokenHealth: { developer: { status: developerStatus } },
    },
  };
}

export function projectPlatformHealthForConsumer<T extends Record<string, unknown>>(health: T): T {
  const generatedAt = isoTimestampOrNull(health.generatedAt);
  const overallStatus = asMember(health.overallStatus, OVERALL_STATUS) ?? 'unknown';
  const observability = health.observability as Record<string, unknown> | undefined;
  const projectedObservability = projectConsumerObservabilityBlock({
    metricsConfigured: Boolean(observability?.metricsConfigured),
    grafanaUrl: observability?.grafanaUrl as string | undefined,
    prometheusUrl: observability?.prometheusUrl as string | undefined,
    alertmanagerUrl: observability?.alertmanagerUrl as string | undefined,
  });

  const alerts = Array.isArray(health.alerts)
    ? (health.alerts as Array<Record<string, unknown>>)
        .slice(0, 10)
        .map((alert) => projectPlatformHealthAlertForConsumer(alert))
    : [];

  const queues = Array.isArray(health.queues)
    ? (health.queues as unknown[])
        .map((row) => projectQueueRowForConsumer(row))
        .filter((row): row is Record<string, unknown> => row != null)
    : [];

  const projected: Record<string, unknown> = {
    generatedAt: generatedAt ?? new Date(0).toISOString(),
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

  return projected as T;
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