/**
 * Client-side observation lifecycle projection for Master Admin operational dashboard consumers.
 * Pure — no persistence; reload clears retained last-known state (documented limitation).
 */
import {
  aggregateOperationalHealthResult,
  resolveObservationFreshness,
  type OperationalCoverageState,
  type OperationalFreshnessState,
  type OperationalHealthState,
} from './operational-status-contract';
import {
  evaluatePlatformOperationalStatus,
  mapAggregateToDashboardOverall,
  type PlatformEvaluationInput,
} from './platform-operational-evaluation';

export type DashboardOverallStatus = 'healthy' | 'warning' | 'critical' | 'unknown';

export type OperationalObservationCoverage = 'COMPLETE' | 'INCOMPLETE' | 'NONE' | 'UNKNOWN';

export type OperationalSourceSignalId =
  | 'status-evaluation'
  | 'queue-monitoring'
  | 'platform-health-readiness'
  | 'platform-health-monitoring'
  | 'platform-health-alerts'
  | 'platform-health-resilience';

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
    readinessCollectedInComposition?: boolean;
    monitoringHistoricalWindowQueriedInComposition?: boolean;
    alertsLiveCompositionFetch?: boolean;
    clientMustNotTreatGeneratedAtAsSourceObservation?: boolean;
  };
  platformHealth?: Record<string, unknown> | null;
  resilience?: {
    overall?: 'healthy' | 'warning' | 'critical' | 'unknown';
    generatedAt?: string;
  } | null;
  lastKnownCritical?: {
    summary: string;
    affectedComponent: string;
    observedAt: string;
    uncertain: boolean;
  } | null;
  moduleErrors?: Partial<Record<string, string>>;
  incidents?: Array<{
    id?: string;
    severity: 'critical' | 'warning' | 'info';
    summary?: string;
    affectedComponent?: string;
    lastSeen?: string;
  }>;
}

export interface RetainedCriticalSignalObservation {
  signalId: string;
  severity: 'critical' | 'warning';
  summary: string;
  affectedComponent: string;
  sourceObservedAt: string;
  uncertain: boolean;
}

export interface OperationalSourceObservationState {
  signalId: OperationalSourceSignalId;
  sourceObservedAt: string | null;
  lastSuccessfulObservationAt: string | null;
  lastAttemptedObservationAt: string | null;
  freshness: OperationalFreshnessState;
  staleAfterMs: number | null;
  severity: OperationalHealthState | null;
}

export interface OperationalClientProjectionContext {
  /** Wall-clock instant used for expiry against source timestamps. */
  evaluationNowMs: number;
  /** Server composition anchor from `statusEvaluation.evaluatedAt` at receipt. */
  compositionAnchorMs: number | null;
  /** Client HTTP receipt — not used for source freshness. */
  clientFetchAtMs: number;
  /** Last client fetch attempt (success or failure). */
  lastAttemptAtMs: number;
}

export interface OperationalClientProjection {
  observedOverallStatus: DashboardOverallStatus;
  effectiveOverallStatus: DashboardOverallStatus;
  clientFetchAtMs: number;
  lastAttemptAtMs: number;
  snapshotGeneratedAt: string | null;
  coverage: OperationalObservationCoverage;
  sources: OperationalSourceObservationState[];
  retainedCriticalSignals: RetainedCriticalSignalObservation[];
  lastKnownCritical: OperationalDashboardObservationDto['lastKnownCritical'];
  showLastKnownCritical: boolean;
  currentStatusExpired: boolean;
  missingHistoricalEvidence: boolean;
}

function parseIsoMs(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

function readCoverage(raw: string | undefined): OperationalObservationCoverage {
  if (raw === 'COMPLETE' || raw === 'INCOMPLETE' || raw === 'NONE' || raw === 'UNKNOWN') {
    return raw;
  }
  return 'UNKNOWN';
}

function coverageFromCanonical(coverage: OperationalCoverageState): OperationalObservationCoverage {
  return readCoverage(coverage);
}

function isAtCompositionInstant(
  dto: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
): boolean {
  const anchor = ctx.compositionAnchorMs ?? parseIsoMs(dto.statusEvaluation?.evaluatedAt);
  if (anchor == null) return false;
  return ctx.evaluationNowMs === anchor;
}

function queueCountsFromPlatformHealth(ph: Record<string, unknown> | null | undefined): {
  critical: number | null;
  warning: number | null;
} {
  const queues = (ph?.queues as Array<{ status?: string; observation?: string }> | undefined) ?? [];
  const observed = queues.filter((q) => q.observation !== 'unavailable' && q.status !== 'unavailable');
  if (observed.length === 0) return { critical: null, warning: null };
  return {
    critical: observed.filter((q) => q.status === 'critical').length,
    warning: observed.filter((q) => q.status === 'warning').length,
  };
}

export function buildClientPlatformEvaluationInput(
  dto: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
): PlatformEvaluationInput {
  const ph = dto.platformHealth;
  const obs = dto.observations;
  const atComposition = isAtCompositionInstant(dto, ctx);

  const qm = ph?.queueMonitoring as
    | { availability?: string; observedAt?: string; scope?: 'replica' | 'platform' }
    | undefined;
  const readiness = ph?.readiness as { status?: string } | undefined;
  const monitoring = ph?.monitoring as { systemHealth?: string } | undefined;
  const alerts = (ph?.alerts as Array<{ severity?: string }> | undefined) ?? [];
  const counts = queueCountsFromPlatformHealth(ph ?? null);

  const monitoringConfigured =
    ph != null && !dto.moduleErrors?.platformHealth && monitoring != null;

  const activeCriticalAlerts = alerts.filter((a) => a.severity === 'critical').length;

  return {
    nowMs: ctx.evaluationNowMs,
    readinessStatus: readiness?.status ?? null,
    readinessObservedAt: obs?.readinessObservedAt ?? null,
    readinessCollectedInComposition: atComposition && obs?.readinessCollectedInComposition === true,
    readinessScope: qm?.scope === 'platform' ? 'platform' : 'replica',
    queueMonitoring: qm
      ? {
          availability: (qm.availability ?? 'unavailable') as 'observed' | 'unavailable' | 'workers_not_enabled' | 'partial',
          observedAt: qm.observedAt ?? obs?.queueObservedAt ?? undefined,
          scope: qm.scope,
        }
      : obs?.queueObservedAt
        ? { availability: 'observed', observedAt: obs.queueObservedAt, scope: 'replica' as const }
        : null,
    queueCollectedInComposition:
      atComposition && (obs?.queueObservedAt != null || qm?.observedAt != null),
    queueCriticalCount: counts.critical,
    queueWarningCount: counts.warning,
    monitoringSystemHealth: (monitoring?.systemHealth as string | undefined) ?? null,
    monitoringObservedAt: obs?.monitoringObservedAt ?? null,
    monitoringConfigured,
    monitoringRequired: true,
    monitoringCollectedInComposition:
      atComposition && obs?.monitoringHistoricalWindowQueriedInComposition === true,
    resilienceOverall: dto.resilience?.overall ?? null,
    resilienceObservedAt: dto.resilience?.generatedAt ?? null,
    resilienceConfigured: dto.resilience != null,
    resilienceCollectedInComposition: atComposition && dto.resilience != null,
    activeCriticalAlerts,
    alertsObservedAt: obs?.alertsObservedAt ?? null,
    alertsConfigured: alerts.length > 0 || obs?.alertsLiveCompositionFetch === true,
    alertsLiveCompositionFetch: atComposition && obs?.alertsLiveCompositionFetch === true,
  };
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
    case 'platform-health-resilience':
      return dto.resilience?.generatedAt ?? null;
    default:
      return null;
  }
}

function evaluateSource(
  dto: OperationalDashboardObservationDto,
  signalId: OperationalSourceSignalId,
  ctx: OperationalClientProjectionContext,
  severity: OperationalHealthState | null,
): OperationalSourceObservationState {
  const sourceObservedAt = sourceObservationAt(dto, signalId);
  const freshness = resolveObservationFreshness({
    observedAtIso: sourceObservedAt,
    evaluationNowMs: ctx.evaluationNowMs,
    sameEvaluationPass: false,
  });
  const lastSuccessfulObservationAt =
    freshness === 'FRESH' && sourceObservedAt ? sourceObservedAt : sourceObservedAt;
  return {
    signalId,
    sourceObservedAt,
    lastSuccessfulObservationAt: lastSuccessfulObservationAt ?? null,
    lastAttemptedObservationAt: new Date(ctx.lastAttemptAtMs).toISOString(),
    freshness,
    staleAfterMs: null,
    severity,
  };
}

function signalsSeverityById(
  evalSignals: ReturnType<typeof evaluatePlatformOperationalStatus>['signals'],
): Partial<Record<OperationalSourceSignalId, OperationalHealthState>> {
  const map: Partial<Record<OperationalSourceSignalId, OperationalHealthState>> = {};
  let readinessIdx = 0;
  for (const s of evalSignals) {
    if (readinessIdx === 0) {
      map['platform-health-readiness'] = s.state;
      readinessIdx += 1;
      continue;
    }
    if (s.state === 'UNKNOWN' && s.required && s.freshness === 'UNAVAILABLE') {
      if (!map['queue-monitoring']) {
        map['queue-monitoring'] = s.state;
        continue;
      }
    }
    if (!map['queue-monitoring'] && (s.freshness === 'FRESH' || s.state !== 'UNKNOWN')) {
      map['queue-monitoring'] = s.state;
      continue;
    }
    if (!map['platform-health-monitoring'] && s.required && s.configured !== false) {
      map['platform-health-monitoring'] = s.state;
      continue;
    }
    if (!map['platform-health-alerts'] && s.required === false) {
      map['platform-health-alerts'] = s.state;
    }
  }
  const aggregate = aggregateOperationalHealthResult(evalSignals);
  map['status-evaluation'] = aggregate.aggregate;
  return map;
}

export function extractRetainedCriticalSignals(
  dto: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
): RetainedCriticalSignalObservation[] {
  const retained: RetainedCriticalSignalObservation[] = [];
  const evaluation = evaluatePlatformOperationalStatus(buildClientPlatformEvaluationInput(dto, ctx));
  const compositionMs = ctx.compositionAnchorMs ?? parseIsoMs(dto.statusEvaluation?.evaluatedAt);

  for (const incident of dto.incidents ?? []) {
    if (incident.severity !== 'critical' && incident.severity !== 'warning') continue;
    const observedAt = incident.lastSeen ?? dto.statusEvaluation?.evaluatedAt ?? dto.generatedAt;
    const freshness = resolveObservationFreshness({
      observedAtIso: observedAt,
      evaluationNowMs: ctx.evaluationNowMs,
      sameEvaluationPass: false,
    });
    if (freshness !== 'FRESH') continue;
    retained.push({
      signalId: `incident:${incident.id ?? incident.summary ?? incident.affectedComponent ?? 'unknown'}`,
      severity: incident.severity,
      summary: incident.summary ?? 'Incident',
      affectedComponent: incident.affectedComponent ?? 'Platform',
      sourceObservedAt: observedAt,
      uncertain: false,
    });
  }

  if (evaluation.aggregate === 'CRITICAL' || evaluation.aggregate === 'DEGRADED') {
    const observedAt =
      dto.observations?.queueObservedAt ??
      dto.statusEvaluation?.evaluatedAt ??
      (compositionMs != null ? new Date(compositionMs).toISOString() : dto.generatedAt);
    retained.push({
      signalId: 'signal:platform-evaluation',
      severity: evaluation.aggregate === 'CRITICAL' ? 'critical' : 'warning',
      summary:
        evaluation.aggregate === 'CRITICAL' ? 'Platform critical' : 'Platform degraded',
      affectedComponent: 'Platform',
      sourceObservedAt: observedAt ?? dto.generatedAt,
      uncertain: !isAtCompositionInstant(dto, ctx),
    });
  }

  return retained;
}

function pickPrimaryCritical(
  retained: RetainedCriticalSignalObservation[],
): OperationalDashboardObservationDto['lastKnownCritical'] {
  const critical = retained.filter((r) => r.severity === 'critical');
  const pick = critical[0] ?? retained[0];
  if (!pick) return null;
  return {
    summary: pick.summary,
    affectedComponent: pick.affectedComponent,
    observedAt: pick.sourceObservedAt,
    uncertain: pick.uncertain,
  };
}

function freshAuthoritativeHealthyForSignal(
  dto: OperationalDashboardObservationDto,
  signalId: string,
  ctx: OperationalClientProjectionContext,
): boolean {
  if (!isAtCompositionInstant(dto, ctx) || dto.moduleErrors?.platformHealth) {
    return false;
  }
  if (signalId.startsWith('incident:') || signalId.startsWith('retained:')) {
    return false;
  }
  if (signalId !== 'signal:platform-evaluation') {
    return false;
  }
  const evaluation = evaluatePlatformOperationalStatus(buildClientPlatformEvaluationInput(dto, ctx));
  return evaluation.aggregate === 'HEALTHY' && evaluation.coverage === 'COMPLETE';
}

function explicitAuthoritativeHealthyClear(
  dto: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
): boolean {
  const moduleErrKeys = Object.keys(dto.moduleErrors ?? {});
  if (moduleErrKeys.length > 0 || dto.moduleErrors?.platformHealth) {
    return false;
  }
  if (!isAtCompositionInstant(dto, ctx)) return false;
  if (dto.lastKnownCritical != null) return false;
  if (dto.incidents?.some((i) => i.severity === 'critical')) return false;
  const evaluation = evaluatePlatformOperationalStatus(buildClientPlatformEvaluationInput(dto, ctx));
  const serverAttested =
    dto.statusEvaluation?.aggregate === 'HEALTHY' && dto.statusEvaluation?.coverage === 'COMPLETE';
  return (
    (evaluation.aggregate === 'HEALTHY' && evaluation.coverage === 'COMPLETE') || serverAttested
  );
}

export function mergeRetainedCriticalSignals(
  previous: RetainedCriticalSignalObservation[],
  incoming: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
  opts: { platformHealthPartial: boolean; responseSuccessful: boolean },
): RetainedCriticalSignalObservation[] {
  if (!opts.responseSuccessful) {
    return previous.map((r) => ({ ...r, uncertain: true }));
  }

  if (explicitAuthoritativeHealthyClear(incoming, ctx)) {
    return extractRetainedCriticalSignals(incoming, ctx);
  }

  const fresh = extractRetainedCriticalSignals(incoming, ctx);
  const freshIds = new Set(fresh.map((f) => f.signalId));

  const merged: RetainedCriticalSignalObservation[] = [];

  for (const prev of previous) {
    if (freshAuthoritativeHealthyForSignal(incoming, prev.signalId, ctx)) {
      continue;
    }
    if (freshIds.has(prev.signalId)) {
      continue;
    }
    if (opts.platformHealthPartial) {
      merged.push({ ...prev, uncertain: true });
      continue;
    }
    const stillInIncoming =
      prev.signalId.startsWith('incident:') &&
      incoming.incidents?.some(
        (i) =>
          `incident:${i.id ?? i.summary ?? i.affectedComponent}` === prev.signalId &&
          (i.severity === 'critical' || i.severity === 'warning'),
      );
    if (stillInIncoming) {
      merged.push({ ...prev, uncertain: false });
    } else {
      merged.push({ ...prev, uncertain: true });
    }
  }

  for (const f of fresh) {
    merged.push(f);
  }

  const byId = new Map<string, RetainedCriticalSignalObservation>();
  for (const m of merged) {
    const existing = byId.get(m.signalId);
    if (!existing || (m.severity === 'critical' && existing.severity !== 'critical')) {
      byId.set(m.signalId, m);
    }
  }
  return [...byId.values()];
}

export function projectOperationalDashboardState(
  dto: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
  retainedCriticalSignals: RetainedCriticalSignalObservation[] = [],
): OperationalClientProjection {
  const evaluation = evaluatePlatformOperationalStatus(buildClientPlatformEvaluationInput(dto, ctx));
  const severityById = signalsSeverityById(evaluation.signals);

  const sources: OperationalSourceObservationState[] = [
    evaluateSource(dto, 'status-evaluation', ctx, severityById['status-evaluation'] ?? null),
    evaluateSource(dto, 'queue-monitoring', ctx, severityById['queue-monitoring'] ?? null),
    evaluateSource(dto, 'platform-health-readiness', ctx, severityById['platform-health-readiness'] ?? null),
    evaluateSource(dto, 'platform-health-monitoring', ctx, severityById['platform-health-monitoring'] ?? null),
    evaluateSource(dto, 'platform-health-alerts', ctx, severityById['platform-health-alerts'] ?? null),
    evaluateSource(dto, 'platform-health-resilience', ctx, severityById['platform-health-resilience'] ?? null),
  ];

  const observedOverallStatus = dto.statusEvaluation?.overall ?? dto.overallStatus ?? 'unknown';
  const coverage = coverageFromCanonical(evaluation.coverage);
  const effectiveOverallStatus = mapAggregateToDashboardOverall(evaluation.aggregate);

  const evaluationFresh = sources.every(
    (s) => s.signalId !== 'status-evaluation' || s.freshness !== 'UNAVAILABLE',
  );
  const currentStatusExpired =
    !isAtCompositionInstant(dto, ctx) || !evaluationFresh || effectiveOverallStatus === 'unknown';

  const lastKnownCritical =
    dto.lastKnownCritical ?? pickPrimaryCritical(retainedCriticalSignals);
  const showLastKnownCritical =
    retainedCriticalSignals.length > 0 &&
    (effectiveOverallStatus !== 'critical' ||
      retainedCriticalSignals.some((r) => r.uncertain));

  const missingHistoricalEvidence =
    retainedCriticalSignals.length === 0 &&
    observedOverallStatus === 'unknown' &&
    dto.incidents == null;

  return {
    observedOverallStatus,
    effectiveOverallStatus,
    clientFetchAtMs: ctx.clientFetchAtMs,
    lastAttemptAtMs: ctx.lastAttemptAtMs,
    snapshotGeneratedAt: dto.observations?.snapshotGeneratedAt ?? null,
    coverage,
    sources,
    retainedCriticalSignals,
    lastKnownCritical,
    showLastKnownCritical,
    currentStatusExpired,
    missingHistoricalEvidence,
  };
}

export function mergeOperationalDashboardDto(
  previous: OperationalDashboardObservationDto | null,
  incoming: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
  previousRetained: RetainedCriticalSignalObservation[] = [],
): {
  dto: OperationalDashboardObservationDto;
  retained: RetainedCriticalSignalObservation[];
} {
  const platformHealthPartial = Boolean(incoming.moduleErrors?.platformHealth);

  let startRetained = previousRetained;
  if (startRetained.length === 0 && previous?.lastKnownCritical) {
    startRetained = [
      {
        signalId: `retained:${previous.lastKnownCritical.affectedComponent}:${previous.lastKnownCritical.summary}`,
        severity: 'critical',
        summary: previous.lastKnownCritical.summary,
        affectedComponent: previous.lastKnownCritical.affectedComponent,
        sourceObservedAt: previous.lastKnownCritical.observedAt,
        uncertain: previous.lastKnownCritical.uncertain,
      },
    ];
  }

  const merged: OperationalDashboardObservationDto = {
    ...incoming,
    incidents: incoming.incidents ?? previous?.incidents,
    moduleErrors: { ...previous?.moduleErrors, ...incoming.moduleErrors },
  };

  if (platformHealthPartial && previous) {
    merged.overallStatus = previous.overallStatus;
    merged.statusEvaluation = previous.statusEvaluation ?? merged.statusEvaluation;
    merged.platformHealth = previous.platformHealth ?? merged.platformHealth;
  }

  const retained = mergeRetainedCriticalSignals(startRetained, merged, ctx, {
    platformHealthPartial,
    responseSuccessful: !platformHealthPartial,
  });

  const primary = pickPrimaryCritical(retained);
  merged.lastKnownCritical = primary ?? merged.lastKnownCritical ?? null;

  return { dto: merged, retained };
}