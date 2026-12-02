/**
 * P2B.4 — structural consumer-safe error projection (OD-P2B-07/08).
 * No regex-only redaction: allowlisted fields and fail-closed classifications.
 */
import { createHash, randomUUID } from 'crypto';
import { Logger } from '@nestjs/common';
import {
  MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS,
  type MasterDashboardConsumerErrorCode,
  type MasterDashboardConsumerModuleErrorDto,
  type MasterDashboardConsumerObservabilityDto,
  legacyMarkerToConsumerCode,
} from '../../../../shared/master-dashboard/consumer-safe-error-contract';
import { OperationalDependencyDeadlineError, P2B3_ADMISSION_BUSY_MARKER, P2B3_CALLER_DEADLINE_MARKER } from './p2b3-deadline';
import { OperationalDependencyAdmissionError } from './p2b3-dependency-admission';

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

export function createMasterDashboardCorrelationId(seed?: string): string {
  if (seed) {
    return createHash('sha256').update(seed).digest('hex').slice(0, 16);
  }
  return randomUUID().replace(/-/g, '').slice(0, 16);
}

export interface ClassifiedDashboardDependencyFailure {
  code: MasterDashboardConsumerErrorCode;
  legacyMarker: string;
  errorName: string;
}

export function classifyDashboardDependencyFailure(err: unknown): ClassifiedDashboardDependencyFailure {
  if (err instanceof OperationalDependencyDeadlineError) {
    return {
      code: 'dependency_timeout',
      legacyMarker: P2B3_CALLER_DEADLINE_MARKER,
      errorName: err.name,
    };
  }
  if (err instanceof OperationalDependencyAdmissionError) {
    return {
      code: 'dependency_admission_unavailable',
      legacyMarker: P2B3_ADMISSION_BUSY_MARKER,
      errorName: err.name,
    };
  }
  if (err instanceof Error && err.name === 'AbortError') {
    return {
      code: 'dependency_cancelled',
      legacyMarker: MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS.DEPENDENCY_UNAVAILABLE,
      errorName: err.name,
    };
  }
  return {
    code: 'dependency_unavailable',
    legacyMarker: MASTER_DASHBOARD_LEGACY_MODULE_ERROR_MARKERS.DEPENDENCY_UNAVAILABLE,
    errorName: err instanceof Error ? err.name : 'UnknownError',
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
    logSanitizedConsumerDiagnostic(options.logger, {
      correlationId: options.correlationId,
      dependency: options.dependency,
      code: classified.code,
      errorName: classified.errorName,
      raw: err,
    });
  }
  return classified.legacyMarker;
}

export interface SanitizedConsumerDiagnosticLog {
  correlationId: string;
  dependency: string;
  code: MasterDashboardConsumerErrorCode;
  errorName: string;
}

export function logSanitizedConsumerDiagnostic(
  logger: Logger,
  entry: SanitizedConsumerDiagnosticLog & { raw: unknown },
): void {
  const internalHint = sanitizeDiagnosticHint(entry.raw);
  logger.warn(
    `master_dashboard_consumer_diagnostic correlationId=${entry.correlationId} dependency=${entry.dependency} code=${entry.code} errorName=${entry.errorName}${internalHint ? ` hint=${internalHint}` : ''}`,
  );
}

function sanitizeDiagnosticHint(raw: unknown): string | null {
  if (!(raw instanceof Error)) return null;
  const msg = raw.message?.trim();
  if (!msg) return null;
  const lowered = msg.toLowerCase();
  for (const forbidden of FORBIDDEN_SUBSTRINGS) {
    if (lowered.includes(forbidden.toLowerCase())) {
      return '[redacted_unsafe]';
    }
  }
  return msg.slice(0, 120);
}

export function buildConsumerModuleErrorDetails(
  moduleErrors: Partial<Record<string, string>>,
  correlationId: string,
): Partial<Record<string, MasterDashboardConsumerModuleErrorDto>> {
  const out: Partial<Record<string, MasterDashboardConsumerModuleErrorDto>> = {};
  for (const [dependency, marker] of Object.entries(moduleErrors)) {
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
    metricsConfigured: input.metricsConfigured,
    accessClass: 'restricted_operational_runbook',
    grafanaConfigured: Boolean(input.grafanaUrl),
    prometheusConfigured: Boolean(input.prometheusUrl),
    alertmanagerConfigured: Boolean(input.alertmanagerUrl),
  };
}

const POLL_ALERT_TITLE_PREFIX = 'Poll failure:';

export function projectPlatformHealthForConsumer<T extends Record<string, unknown>>(health: T): T {
  const observability = health.observability as Record<string, unknown> | undefined;
  const projectedObservability = projectConsumerObservabilityBlock({
    metricsConfigured: Boolean(observability?.metricsConfigured),
    grafanaUrl: observability?.grafanaUrl as string | undefined,
    prometheusUrl: observability?.prometheusUrl as string | undefined,
    alertmanagerUrl: observability?.alertmanagerUrl as string | undefined,
  });

  const alerts = Array.isArray(health.alerts)
    ? (health.alerts as Array<Record<string, unknown>>).map((alert) =>
        projectPlatformHealthAlertForConsumer(alert),
      )
    : health.alerts;

  const queueMonitoring = health.queueMonitoring as Record<string, unknown> | undefined;
  const safeQueueReason =
    typeof queueMonitoring?.reason === 'string' &&
    /^[a-z0-9_]+$/.test(queueMonitoring.reason)
      ? queueMonitoring.reason
      : queueMonitoring?.reason
        ? 'unavailable'
        : queueMonitoring?.reason;

  return {
    ...health,
    alerts,
    observability: projectedObservability,
    queueMonitoring: queueMonitoring
      ? {
          ...queueMonitoring,
          reason: safeQueueReason,
        }
      : queueMonitoring,
  };
}

function projectPlatformHealthAlertForConsumer(alert: Record<string, unknown>): Record<string, unknown> {
  const title = typeof alert.title === 'string' ? alert.title : '';
  if (title.startsWith(POLL_ALERT_TITLE_PREFIX)) {
    return {
      ...alert,
      summary: 'A telemetry poll job failed in the selected window.',
    };
  }
  const summary = typeof alert.summary === 'string' ? alert.summary : '';
  if (containsForbiddenConsumerSubstring(summary)) {
    return { ...alert, summary: 'Operational alert (details restricted).' };
  }
  return alert;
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