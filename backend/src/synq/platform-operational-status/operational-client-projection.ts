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

export type OperationalVerificationState = 'VERIFIED' | 'REFRESHING' | 'UNVERIFIED';

export const CANONICAL_SOURCE_SIGNAL_IDS = [
  'queue-monitoring',
  'platform-health-readiness',
  'platform-health-monitoring',
  'platform-health-alerts',
] as const;

export type OperationalSourceSignalId =
  | 'status-evaluation'
  | (typeof CANONICAL_SOURCE_SIGNAL_IDS)[number];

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
    monitoringCollectedInComposition?: boolean;
    /** True when the incidents array is a complete authoritative snapshot for resolution. */
    incidentsListComplete?: boolean;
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
  /** Prior module failures retained for audit; not merged into current error surface. */
  historicalModuleErrors?: Partial<Record<string, string>>;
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
  /** Wall-clock instant used for current validity evaluation. */
  evaluationNowMs: number;
  /** Client receipt instant for the composition payload (never fabricated from Date.now() when server evidence missing). */
  compositionReceiptMs: number | null;
  /** Server `statusEvaluation.evaluatedAt` only; null when absent or invalid. */
  serverEvaluatedAtMs: number | null;
  clientFetchAtMs: number;
  lastAttemptAtMs: number;
  /** True only for the commit projection tied to a successful HTTP response receipt. */
  atResponseReceipt?: boolean;
  verificationState?: OperationalVerificationState;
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
  /** Server-attested aggregate still verified under composition-receipt projection semantics. */
  compositionVerifiedAtReceipt: boolean;
  /** True when currently verified status is not composition-attested (distinct from observation-time display). */
  currentStatusExpired: boolean;
  /** Client verification lifecycle separate from server observation timestamps. */
  verificationState: OperationalVerificationState;
  /** Server-attested aggregate at observation time (may differ from effective when unverified). */
  attestedOverallStatus: DashboardOverallStatus;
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

/** Server composition provenance applies only on the explicit post-response receipt projection. */
export function serverCompositionProvenanceActive(ctx: OperationalClientProjectionContext): boolean {
  return ctx.atResponseReceipt === true && ctx.serverEvaluatedAtMs != null;
}

function serverEvaluatedAtMsFromDto(dto: OperationalDashboardObservationDto): number | null {
  return parseIsoMs(dto.statusEvaluation?.evaluatedAt);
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
  const provenance = serverCompositionProvenanceActive(ctx);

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

  const queueObservedAt = obs?.queueObservedAt ?? qm?.observedAt ?? null;

  return {
    nowMs: ctx.evaluationNowMs,
    readinessStatus: readiness?.status ?? null,
    readinessObservedAt: obs?.readinessObservedAt ?? null,
    readinessCollectedInComposition: provenance && obs?.readinessCollectedInComposition === true,
    queueMonitoring: qm
      ? {
          availability: (qm.availability ?? 'unavailable') as
            | 'observed'
            | 'unavailable'
            | 'workers_not_enabled'
            | 'partial',
          observedAt: queueObservedAt ?? undefined,
          scope: qm.scope ?? 'replica',
        }
      : queueObservedAt
        ? { availability: 'observed', observedAt: queueObservedAt, scope: 'replica' as const }
        : null,
    queueCollectedInComposition: provenance && queueObservedAt != null,
    queueCriticalCount: counts.critical,
    queueWarningCount: counts.warning,
    monitoringSystemHealth: (monitoring?.systemHealth as string | undefined) ?? null,
    monitoringObservedAt: obs?.monitoringObservedAt ?? null,
    monitoringConfigured,
    monitoringRequired: true,
    monitoringCollectedInComposition:
      provenance && obs?.monitoringCollectedInComposition === true,
    readinessScope: 'replica',
    activeCriticalAlerts,
    alertsObservedAt: obs?.alertsObservedAt ?? null,
    alertsConfigured: alerts.length > 0 || obs?.alertsLiveCompositionFetch === true,
    alertsLiveCompositionFetch: provenance && obs?.alertsLiveCompositionFetch === true,
  };
}

function sourceCompositionPass(
  dto: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
  signalId: OperationalSourceSignalId,
): boolean {
  if (!serverCompositionProvenanceActive(ctx)) return false;
  const obs = dto.observations;
  switch (signalId) {
    case 'status-evaluation':
      return dto.statusEvaluation?.evaluatedAt != null;
    case 'queue-monitoring':
      return obs?.queueObservedAt != null;
    case 'platform-health-readiness':
      return obs?.readinessCollectedInComposition === true;
    case 'platform-health-monitoring':
      return false;
    case 'platform-health-alerts':
      return obs?.alertsLiveCompositionFetch === true;
    default:
      return false;
  }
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

function severityForSource(
  dto: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
  signalId: OperationalSourceSignalId,
): OperationalHealthState | null {
  const evaluation = evaluatePlatformOperationalStatus(buildClientPlatformEvaluationInput(dto, ctx));
  const input = buildClientPlatformEvaluationInput(dto, ctx);

  switch (signalId) {
    case 'queue-monitoring': {
      const qm = input.queueMonitoring;
      if (!qm || qm.availability !== 'observed') return 'UNKNOWN';
      if (input.queueCriticalCount == null && input.queueWarningCount == null) return 'UNKNOWN';
      const crit = input.queueCriticalCount ?? 0;
      const warn = input.queueWarningCount ?? 0;
      if (crit > 0) return 'CRITICAL';
      if (warn > 0) return 'DEGRADED';
      return 'HEALTHY';
    }
    case 'platform-health-readiness': {
      const status = input.readinessStatus;
      if (status === 'ok') return 'HEALTHY';
      if (status === 'degraded') return 'DEGRADED';
      return 'UNKNOWN';
    }
    case 'platform-health-monitoring': {
      const health = input.monitoringSystemHealth;
      if (health === 'critical') return 'CRITICAL';
      if (health === 'warning') return 'DEGRADED';
      if (health === 'healthy') return 'HEALTHY';
      return null;
    }
    case 'platform-health-alerts':
      if ((input.activeCriticalAlerts ?? 0) > 0) return 'CRITICAL';
      return 'HEALTHY';
    case 'status-evaluation':
      return evaluation.aggregate;
    default:
      return null;
  }
}

function evaluateSource(
  dto: OperationalDashboardObservationDto,
  signalId: OperationalSourceSignalId,
  ctx: OperationalClientProjectionContext,
): OperationalSourceObservationState {
  const sourceObservedAt = sourceObservationAt(dto, signalId);
  const freshness = resolveObservationFreshness({
    observedAtIso: sourceObservedAt,
    evaluationNowMs: ctx.evaluationNowMs,
    sameEvaluationPass: sourceCompositionPass(dto, ctx, signalId),
  });
  const severity = severityForSource(dto, ctx, signalId);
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

function incidentSignalId(incident: NonNullable<OperationalDashboardObservationDto['incidents']>[number]): string | null {
  if (!incident.id) return null;
  return `incident:${incident.id}`;
}

function sourceRetentionLabel(signalId: OperationalSourceSignalId): { summary: string; affectedComponent: string } {
  switch (signalId) {
    case 'queue-monitoring':
      return { summary: 'Queue monitoring critical', affectedComponent: 'Workers' };
    case 'platform-health-readiness':
      return { summary: 'Readiness degraded', affectedComponent: 'Runtime' };
    case 'platform-health-monitoring':
      return { summary: 'Monitoring critical', affectedComponent: 'Observability' };
    case 'platform-health-alerts':
      return { summary: 'Active critical alerts', affectedComponent: 'Alerts' };
    default:
      return { summary: 'Platform status', affectedComponent: 'Platform' };
  }
}

export function extractRetainedCriticalSignals(
  dto: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
): RetainedCriticalSignalObservation[] {
  const retained: RetainedCriticalSignalObservation[] = [];

  for (const signalId of CANONICAL_SOURCE_SIGNAL_IDS) {
    const source = evaluateSource(dto, signalId, ctx);
    if (source.freshness !== 'FRESH' || !source.sourceObservedAt) continue;
    if (source.severity !== 'CRITICAL' && source.severity !== 'DEGRADED') continue;
    const label = sourceRetentionLabel(signalId);
    retained.push({
      signalId,
      severity: source.severity === 'CRITICAL' ? 'critical' : 'warning',
      summary: label.summary,
      affectedComponent: label.affectedComponent,
      sourceObservedAt: source.sourceObservedAt,
      uncertain: !serverCompositionProvenanceActive(ctx),
    });
  }

  for (const incident of dto.incidents ?? []) {
    if (incident.severity !== 'critical' && incident.severity !== 'warning') continue;
    const signalId = incidentSignalId(incident);
    if (!signalId || !incident.lastSeen) continue;
    const freshness = resolveObservationFreshness({
      observedAtIso: incident.lastSeen,
      evaluationNowMs: ctx.evaluationNowMs,
      sameEvaluationPass: false,
    });
    if (freshness !== 'FRESH') continue;
    retained.push({
      signalId,
      severity: incident.severity,
      summary: incident.summary ?? 'Incident',
      affectedComponent: incident.affectedComponent ?? 'Platform',
      sourceObservedAt: incident.lastSeen,
      uncertain: !serverCompositionProvenanceActive(ctx),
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

function platformHealthBlocksSignalResolution(
  incoming: OperationalDashboardObservationDto,
  signalId: string,
): boolean {
  if (incoming.moduleErrors?.platformHealth) return true;
  if (signalId.startsWith('incident:') || (CANONICAL_SOURCE_SIGNAL_IDS as readonly string[]).includes(signalId)) {
    return Boolean(incoming.moduleErrors?.platformHealth);
  }
  return false;
}

function seedDisplayOnlyFromLastKnown(
  dto: OperationalDashboardObservationDto,
): RetainedCriticalSignalObservation[] {
  const lkc = dto.lastKnownCritical;
  if (!lkc) return [];
  return [
    {
      signalId: `last-known:${lkc.affectedComponent}`,
      severity: 'critical',
      summary: lkc.summary,
      affectedComponent: lkc.affectedComponent,
      sourceObservedAt: lkc.observedAt,
      uncertain: true,
    },
  ];
}

function seedRetainedFromIncidents(
  dto: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
): RetainedCriticalSignalObservation[] {
  const retained: RetainedCriticalSignalObservation[] = [];
  for (const incident of dto.incidents ?? []) {
    if (!incident.id) continue;
    if (incident.severity !== 'critical' && incident.severity !== 'warning') continue;
    if (!incident.lastSeen) continue;
    const freshness = resolveObservationFreshness({
      observedAtIso: incident.lastSeen,
      evaluationNowMs: ctx.evaluationNowMs,
      sameEvaluationPass: false,
    });
    if (freshness !== 'FRESH') continue;
    retained.push({
      signalId: `incident:${incident.id}`,
      severity: incident.severity,
      summary: incident.summary ?? 'Incident',
      affectedComponent: incident.affectedComponent ?? 'Platform',
      sourceObservedAt: incident.lastSeen,
      uncertain: !serverCompositionProvenanceActive(ctx),
    });
  }
  return retained;
}

function signalAuthoritativelyResolved(
  signalId: string,
  incoming: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
): boolean {
  if (platformHealthBlocksSignalResolution(incoming, signalId)) return false;
  if (!serverCompositionProvenanceActive(ctx)) return false;

  if (signalId.startsWith('last-known:')) {
    return false;
  }

  if (signalId.startsWith('incident:')) {
    const id = signalId.slice('incident:'.length);
    const match = incoming.incidents?.find((i) => i.id === id);
    if (!match) {
      return incoming.observations?.incidentsListComplete === true;
    }
    if (match.severity === 'critical' || match.severity === 'warning') return false;
    if (!match.lastSeen) return false;
    const freshness = resolveObservationFreshness({
      observedAtIso: match.lastSeen,
      evaluationNowMs: ctx.evaluationNowMs,
      sameEvaluationPass: serverCompositionProvenanceActive(ctx),
    });
    return freshness === 'FRESH';
  }

  if ((CANONICAL_SOURCE_SIGNAL_IDS as readonly string[]).includes(signalId)) {
    const source = evaluateSource(incoming, signalId as OperationalSourceSignalId, ctx);
    if (source.freshness !== 'FRESH' || !source.sourceObservedAt) return false;
    return source.severity === 'HEALTHY';
  }

  return false;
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

  const fresh = opts.platformHealthPartial
    ? []
    : extractRetainedCriticalSignals(incoming, ctx);
  const freshById = new Map(fresh.map((f) => [f.signalId, f]));

  const merged: RetainedCriticalSignalObservation[] = [];

  for (const prev of previous) {
    if (signalAuthoritativelyResolved(prev.signalId, incoming, ctx)) {
      continue;
    }
    const updated = freshById.get(prev.signalId);
    if (updated) {
      merged.push(updated);
      freshById.delete(prev.signalId);
      continue;
    }
    if (opts.platformHealthPartial) {
      merged.push({ ...prev, uncertain: true });
      continue;
    }
    merged.push({ ...prev, uncertain: true });
  }

  for (const f of freshById.values()) {
    merged.push(f);
  }

  return merged;
}

function mergeModuleErrors(
  previous: OperationalDashboardObservationDto | null,
  incoming: OperationalDashboardObservationDto,
  platformHealthPartial: boolean,
): { current: Partial<Record<string, string>>; historical: Partial<Record<string, string>> } {
  const incomingCurrent = { ...(incoming.moduleErrors ?? {}) };
  const previousHistorical = {
    ...(previous?.historicalModuleErrors ?? {}),
  };

  if (platformHealthPartial) {
    return {
      current: incomingCurrent,
      historical: { ...previousHistorical, ...incomingCurrent },
    };
  }

  const historical = { ...previousHistorical };
  for (const [key, value] of Object.entries(incomingCurrent)) {
    historical[key] = value;
  }
  for (const key of Object.keys(historical)) {
    if (!(key in incomingCurrent)) {
      delete historical[key];
    }
  }

  return { current: incomingCurrent, historical };
}

export function projectOperationalDashboardState(
  dto: OperationalDashboardObservationDto,
  ctx: OperationalClientProjectionContext,
  retainedCriticalSignals: RetainedCriticalSignalObservation[] = [],
): OperationalClientProjection {
  const evaluation = evaluatePlatformOperationalStatus(buildClientPlatformEvaluationInput(dto, ctx));

  const sources: OperationalSourceObservationState[] = [
    evaluateSource(dto, 'status-evaluation', ctx),
    ...CANONICAL_SOURCE_SIGNAL_IDS.map((id) => evaluateSource(dto, id, ctx)),
  ];

  const observedOverallStatus = dto.statusEvaluation?.overall ?? dto.overallStatus ?? 'unknown';
  const coverage = coverageFromCanonical(evaluation.coverage);
  const effectiveOverallStatus = mapAggregateToDashboardOverall(evaluation.aggregate);

  const evaluationSourceFresh =
    sources.find((s) => s.signalId === 'status-evaluation')?.freshness === 'FRESH';
  const verificationState = ctx.verificationState ?? 'UNVERIFIED';
  const compositionVerifiedAtReceipt =
    verificationState === 'VERIFIED' &&
    serverCompositionProvenanceActive(ctx) &&
    evaluationSourceFresh;
  const currentStatusExpired = !compositionVerifiedAtReceipt;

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
    compositionVerifiedAtReceipt,
    currentStatusExpired,
    verificationState,
    attestedOverallStatus: observedOverallStatus,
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
  compositionReceiptEligible: boolean;
} {
  const platformHealthPartial = Boolean(incoming.moduleErrors?.platformHealth);

  let startRetained = [...previousRetained];
  if (startRetained.length === 0 && previous) {
    startRetained = [
      ...seedRetainedFromIncidents(previous, ctx),
      ...seedDisplayOnlyFromLastKnown(previous),
    ];
  }

  const errors = mergeModuleErrors(previous, incoming, platformHealthPartial);

  const merged: OperationalDashboardObservationDto = {
    ...incoming,
    incidents: incoming.incidents ?? previous?.incidents,
    moduleErrors: errors.current,
    historicalModuleErrors: errors.historical,
  };

  if (platformHealthPartial && previous) {
    merged.overallStatus = previous.overallStatus;
    merged.statusEvaluation = previous.statusEvaluation ?? merged.statusEvaluation;
    merged.platformHealth = previous.platformHealth ?? merged.platformHealth;
    merged.observations = previous.observations ?? merged.observations;
    merged.generatedAt = previous.generatedAt;
  }

  let retained = mergeRetainedCriticalSignals(startRetained, merged, ctx, {
    platformHealthPartial,
    responseSuccessful: !platformHealthPartial,
  });

  if (!platformHealthPartial) {
    const freshCritical = extractRetainedCriticalSignals(merged, ctx);
    const moduleErrorKeys = Object.keys(merged.moduleErrors ?? {}).filter(
      (k) => merged.moduleErrors?.[k as keyof typeof merged.moduleErrors],
    );
    const evaluation = evaluatePlatformOperationalStatus(buildClientPlatformEvaluationInput(merged, ctx));
    const serverAttestedHealthy =
      merged.statusEvaluation?.aggregate === 'HEALTHY' && serverCompositionProvenanceActive(ctx);
    const authoritativeHealthyClear =
      freshCritical.length === 0 &&
      moduleErrorKeys.length === 0 &&
      (evaluation.aggregate === 'HEALTHY' || serverAttestedHealthy);
    if (authoritativeHealthyClear) {
      retained = retained.filter((r) => !r.signalId.startsWith('last-known:'));
    }
  }

  const primary = pickPrimaryCritical(retained);
  merged.lastKnownCritical = primary ?? merged.lastKnownCritical ?? null;

  return {
    dto: merged,
    retained,
    compositionReceiptEligible: !platformHealthPartial,
  };
}