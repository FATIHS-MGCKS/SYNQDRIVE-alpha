/**
 * Client-side observation lifecycle projection for Master Admin operational dashboard consumers.
 * Pure — no persistence; reload clears retained last-known state (documented limitation).
 */
import { resolveObservationFreshness, type OperationalFreshnessState } from './operational-status-contract';

export type DashboardOverallStatus = 'healthy' | 'warning' | 'critical' | 'unknown';

export type OperationalObservationCoverage = 'COMPLETE' | 'INCOMPLETE' | 'NONE' | 'UNKNOWN';

export type OperationalSourceSignalId =
  | 'status-evaluation'
  | 'queue-monitoring'
  | 'platform-health-readiness'
  | 'platform-health-monitoring'
  | 'platform-health-alerts';

export interface OperationalDashboardObservationDto {
  generatedAt: string;
  overallStatus: DashboardOverallStatus;
  statusEvaluation?: {
    overall: DashboardOverallStatus;
    aggregate?: string;
    coverage?: string;
    evaluatedAt: string;
  };
  observations?: {
    snapshotGeneratedAt?: string;
    queueObservedAt?: string | null;
    platformHealthObservedAt?: string | null;
    readinessObservedAt?: string | null;
    monitoringObservedAt?: string | null;
    alertsObservedAt?: string | null;
    clientMustNotTreatGeneratedAtAsSourceObservation?: boolean;
  };
  lastKnownCritical?: {
    summary: string;
    affectedComponent: string;
    observedAt: string;
    uncertain: boolean;
  } | null;
  moduleErrors?: Partial<Record<string, string>>;
  incidents?: Array<{ severity: 'critical' | 'warning' | 'info' }>;
}

export interface OperationalSourceObservationState {
  signalId: OperationalSourceSignalId;
  sourceObservedAt: string | null;
  lastSuccessfulObservationAt: string | null;
  lastAttemptedObservationAt: string | null;
  freshness: OperationalFreshnessState;
  staleAfterMs: number | null;
}

export interface OperationalClientProjectionContext {
  evaluationNowMs: number;
  clientFetchAtMs: number;
  lastAttemptAtMs: number;
  evaluationPassActive: boolean;
}

export interface OperationalClientProjection {
  observedOverallStatus: DashboardOverallStatus;
  effectiveOverallStatus: DashboardOverallStatus;
  clientFetchAtMs: number;
  lastAttemptAtMs: number;
  snapshotGeneratedAt: string | null;
  coverage: OperationalObservationCoverage;
  sources: OperationalSourceObservationState[];
  lastKnownCritical: OperationalDashboardObservationDto['lastKnownCritical'];
  showLastKnownCritical: boolean;
  currentStatusExpired: boolean;
  missingHistoricalEvidence: boolean;
}

function readCoverage(
  raw: string | undefined,
): OperationalObservationCoverage {
  if (raw === 'COMPLETE' || raw === 'INCOMPLETE' || raw === 'NONE' || raw === 'UNKNOWN') {
    return raw;
  }
  return 'UNKNOWN';
}

function sourceObservationAt(
  dto: OperationalDashboardObservationDto,
  signalId: OperationalSourceSignalId,
): string | null {
  const obs = dto.observations;
  switch (signalId) {
    case 'status-evaluation':
      return dto.statusEvaluation?.evaluatedAt ?? null;
    case 'queue-monitoring':
      return obs?.queueObservedAt ?? null;
    case 'platform-health-readiness':
      return obs?.readinessObservedAt ?? null;
    case 'platform-health-monitoring':
      return obs?.monitoringObservedAt ?? null;
    case 'platform-health-alerts':
      return obs?.alertsObservedAt ?? null;
    default:
      return null;
  }
}

function evaluateSource(
  dto: OperationalDashboardObservationDto,
  signalId: OperationalSourceSignalId,
  ctx: OperationalClientProjectionContext,
  staleAfterMs: number | null = null,
): OperationalSourceObservationState {
  const sourceObservedAt = sourceObservationAt(dto, signalId);
  const freshness = resolveObservationFreshness({
    observedAtIso: sourceObservedAt,
    evaluationNowMs: ctx.evaluationNowMs,
    staleAfterMs,
    sameEvaluationPass: ctx.evaluationPassActive,
  });
  const lastSuccessfulObservationAt =
    freshness === 'FRESH' && sourceObservedAt ? sourceObservedAt : sourceObservedAt;
  return {
    signalId,
    sourceObservedAt,
    lastSuccessfulObservationAt: lastSuccessfulObservationAt ?? null,
    lastAttemptedObservationAt: new Date(ctx.lastAttemptAtMs).toISOString(),
    freshness,
    staleAfterMs,
  };
}

function isInvalidTimestamp(iso: string | null | undefined): boolean {
  if (!iso) return true;
  const ms = Date.parse(iso);
  return !Number.isFinite(ms);
}

function evaluationSourcesStale(sources: OperationalSourceObservationState[]): boolean {
  const evaluation = sources.find((s) => s.signalId === 'status-evaluation');
  if (!evaluation) return true;
  if (isInvalidTimestamp(evaluation.sourceObservedAt)) return true;
  return evaluation.freshness !== 'FRESH';
}

export function projectOperationalDashboardState(
  dto: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
): OperationalClientProjection {
  const sources: OperationalSourceObservationState[] = [
    evaluateSource(dto, 'status-evaluation', ctx, null),
    evaluateSource(dto, 'queue-monitoring', ctx, null),
    evaluateSource(dto, 'platform-health-readiness', ctx, null),
    evaluateSource(dto, 'platform-health-monitoring', ctx, null),
    evaluateSource(dto, 'platform-health-alerts', ctx, null),
  ];

  const observedOverallStatus = dto.statusEvaluation?.overall ?? dto.overallStatus ?? 'unknown';
  const coverage = readCoverage(dto.statusEvaluation?.coverage);
  const evaluationStale = evaluationSourcesStale(sources);
  const currentStatusExpired = evaluationStale;

  let effectiveOverallStatus = observedOverallStatus;
  if (evaluationStale) {
    effectiveOverallStatus = 'unknown';
  }

  const lastKnownCritical = dto.lastKnownCritical ?? null;
  const showLastKnownCritical =
    lastKnownCritical != null &&
    (effectiveOverallStatus !== 'critical' || lastKnownCritical.uncertain);

  const missingHistoricalEvidence =
    lastKnownCritical == null && observedOverallStatus === 'unknown' && dto.incidents == null;

  return {
    observedOverallStatus,
    effectiveOverallStatus,
    clientFetchAtMs: ctx.clientFetchAtMs,
    lastAttemptAtMs: ctx.lastAttemptAtMs,
    snapshotGeneratedAt: dto.observations?.snapshotGeneratedAt ?? null,
    coverage,
    sources,
    lastKnownCritical,
    showLastKnownCritical,
    currentStatusExpired,
    missingHistoricalEvidence,
  };
}

function hasFreshAuthoritativeHealthyResolution(
  incoming: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
): boolean {
  const projection = projectOperationalDashboardState(incoming, ctx);
  return (
    projection.effectiveOverallStatus === 'healthy' &&
    incoming.statusEvaluation?.aggregate === 'HEALTHY' &&
    !incoming.incidents?.some((i) => i.severity === 'critical')
  );
}

export function mergeOperationalDashboardDto(
  previous: OperationalDashboardObservationDto | null,
  incoming: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
): OperationalDashboardObservationDto {
  const merged: OperationalDashboardObservationDto = {
    ...incoming,
    incidents: incoming.incidents ?? previous?.incidents,
    moduleErrors: { ...previous?.moduleErrors, ...incoming.moduleErrors },
  };

  if (
    !incoming.moduleErrors?.platformHealth &&
    hasFreshAuthoritativeHealthyResolution(incoming, ctx)
  ) {
    merged.lastKnownCritical = incoming.lastKnownCritical ?? null;
    return merged;
  }

  if (incoming.lastKnownCritical) {
    merged.lastKnownCritical = incoming.lastKnownCritical;
    return merged;
  }

  if (previous?.lastKnownCritical && merged.lastKnownCritical == null) {
    const stillCriticalEvidence =
      incoming.overallStatus === 'critical' ||
      incoming.incidents?.some((i) => i.severity === 'critical') ||
      incoming.statusEvaluation?.overall === 'critical';
    if (!stillCriticalEvidence || incoming.moduleErrors?.platformHealth) {
      merged.lastKnownCritical = {
        ...previous.lastKnownCritical,
        uncertain: true,
      };
    }
  }

  if (incoming.moduleErrors?.platformHealth && previous) {
    merged.overallStatus = previous.overallStatus;
    merged.statusEvaluation = previous.statusEvaluation ?? merged.statusEvaluation;
    if (!merged.lastKnownCritical && previous.lastKnownCritical) {
      merged.lastKnownCritical = { ...previous.lastKnownCritical, uncertain: true };
    }
  }

  return merged;
}