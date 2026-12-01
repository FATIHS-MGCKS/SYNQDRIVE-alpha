import {
  R9_ALERT_CONTRACT_FIELDS,
  R9_ALERT_DEFINITION_STATUS_VALUES,
  R9_AUTHORITATIVE_ALERT_CODES,
  R9_DEFINITION_CONTRACTS,
  R9_IGNITION_ID,
  R9_SPEED_ID,
  r9DefinitionStableId,
} from './dimo-r9-webhook-health.evaluator';
import type {
  DimoProviderAccessState,
  DimoR9WebhookAlertDto,
  DimoR9WebhookChannelDto,
  DimoR9WebhookDefinitionDto,
  DimoR9WebhookHealthDto,
  DimoR9WebhookOverallState,
} from './dimo-r9-webhook-health.types';

const ALLOWED_ROOT_KEYS = new Set([
  'generatedAt',
  'checkedAt',
  'cacheExpiresAt',
  'isStale',
  'staleReason',
  'overall',
  'providerAccessState',
  'lastSuccessfulProviderCheckAt',
  'lastProviderError',
  'refreshCadenceMs',
  'minManualRefreshIntervalMs',
  'rateLimitRetryAfterMs',
  'servedFromCache',
  'wakePipelineEvidence',
  'cohort',
  'speed',
  'ignition',
  'diagnostics',
] as const);

const OVERALL_STATES = new Set<DimoR9WebhookOverallState>([
  'HEALTHY',
  'DEGRADED',
  'CRITICAL',
  'UNKNOWN',
  'NOT_CONFIGURED',
  'STALE',
]);

const PROVIDER_STATES = new Set<DimoProviderAccessState>([
  'OK',
  'UNAVAILABLE',
  'AUTH_ERROR',
  'RATE_LIMIT',
  'TIMEOUT',
  'PROVIDER_5XX',
  'ERROR',
  'UNKNOWN',
  'NOT_CONFIGURED',
]);

const ALERT_SEVERITIES = new Set(['CRITICAL', 'HIGH', 'WARNING', 'UNKNOWN', 'LOW']);
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STABLE_ID_RE = /^[a-f0-9]{12}$/;
const METRIC_NAMES = new Set(['vss.speed', 'vss.isIgnitionOn']);
const WEBHOOK_IDS = new Set([R9_SPEED_ID, R9_IGNITION_ID]);
const DISPLAY_NAMES = new Set([
  R9_DEFINITION_CONTRACTS.speed.displayName,
  R9_DEFINITION_CONTRACTS.ignition.displayName,
]);
const TRIGGER_SEMANTICS = new Set([
  'DIMO Vehicle Trigger',
  'Geschwindigkeit > 3 km/h (R9 Wake)',
  'Zündung AN (R9 Wake)',
]);
const DEFINITION_STATUSES = new Set(['enabled', 'failed', 'disabled']);
const CONDITIONS = new Set([
  R9_DEFINITION_CONTRACTS.speed.condition,
  R9_DEFINITION_CONTRACTS.ignition.condition,
]);
const STALE_REASONS = new Set([
  'MISSING_PROVIDER_CHECK_TIMESTAMP',
  'PROVIDER_CHECK_AGE_EXCEEDED',
  'TTL_EXPIRED',
  'stale',
]);

const KNOWN_DIAGNOSTIC_LINES = new Set([
  'DIMO Webhook-Liste nicht lesbar.',
  'Speed-Webhook-Abonnements nicht lesbar.',
  'Ignition-Webhook-Abonnements nicht lesbar.',
  'DIMO konnte nicht abgefragt werden.',
  'Ungültige R9-Cohort-Konfiguration — Provider-Paritätsprüfung ausgesetzt.',
  'Manuelle Aktualisierung rate-limitiert — angezeigte Daten können veraltet sein.',
  'Provider-Abfrage durch andere Replica — keine aktuellen Daten.',
]);

const COHORT_DIAGNOSTIC = /^cohort:[A-Z0-9_]{1,64}$/;

export function providerDiagnosticCode(state: DimoProviderAccessState): string {
  return `R9_PROVIDER_${state}`;
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function asIsoOrNull(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? value : null;
}

function asRefreshIntervalMs(value: unknown): number | null {
  const n = asFiniteNumber(value);
  if (n == null || n < 1_000 || n > 3_600_000) return null;
  return Math.trunc(n);
}

function sanitizeTokenIdList(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => (typeof entry === 'number' && Number.isFinite(entry) ? Math.trunc(entry) : null))
    .filter((entry): entry is number => entry != null && entry >= 0);
}

function sanitizeAlert(raw: unknown): DimoR9WebhookAlertDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const code =
    typeof src.code === 'string' && R9_AUTHORITATIVE_ALERT_CODES.has(src.code) ? src.code : null;
  const severity =
    typeof src.severity === 'string' && ALERT_SEVERITIES.has(src.severity) ? src.severity : null;
  if (!code || !severity) return null;
  const out: DimoR9WebhookAlertDto = { code, severity };
  if (src.field !== undefined) {
    if (typeof src.field !== 'string' || !R9_ALERT_CONTRACT_FIELDS.has(src.field)) return null;
    out.field = src.field;
  }
  if (src.status !== undefined) {
    if (typeof src.status !== 'string' || !R9_ALERT_DEFINITION_STATUS_VALUES.has(src.status)) {
      return null;
    }
    out.status = src.status;
  }
  const failureCount = asFiniteNumber(src.failureCount);
  if (failureCount != null) out.failureCount = failureCount;
  const tokenId = asFiniteNumber(src.tokenId);
  if (tokenId != null) out.tokenId = Math.trunc(tokenId);
  const expected = sanitizeTokenIdList(src.expected);
  if (expected.length) out.expected = expected;
  const actual = sanitizeTokenIdList(src.actual);
  if (actual.length) out.actual = actual;
  const httpStatus = asFiniteNumber(src.httpStatus);
  if (httpStatus != null) out.httpStatus = Math.trunc(httpStatus);
  return out;
}

function sanitizeDefinition(raw: unknown): DimoR9WebhookDefinitionDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  if (src.id == null) return null;
  const id = String(src.id);
  if (!UUID_RE.test(id) || !WEBHOOK_IDS.has(id)) return null;
  const stableIdRaw = src.stableId != null ? String(src.stableId) : '';
  if (!STABLE_ID_RE.test(stableIdRaw) || stableIdRaw !== r9DefinitionStableId(id)) return null;
  const metricName =
    src.metricName == null
      ? null
      : typeof src.metricName === 'string' && METRIC_NAMES.has(src.metricName)
        ? src.metricName
        : null;
  const displayName =
    src.displayName == null
      ? null
      : typeof src.displayName === 'string' && DISPLAY_NAMES.has(src.displayName.trim())
        ? src.displayName.trim()
        : null;
  const service = src.service === 'signals' || src.service == null ? (src.service as 'signals' | null) : null;
  const condition =
    src.condition == null
      ? null
      : typeof src.condition === 'string' && CONDITIONS.has(src.condition)
        ? src.condition
        : null;
  const status =
    src.status == null
      ? null
      : typeof src.status === 'string' && DEFINITION_STATUSES.has(src.status)
        ? src.status
        : null;
  const triggerSemantics =
    typeof src.triggerSemantics === 'string' && TRIGGER_SEMANTICS.has(src.triggerSemantics)
      ? src.triggerSemantics
      : null;
  if (!triggerSemantics) return null;
  return {
    id,
    stableId: stableIdRaw,
    displayName,
    metricName,
    service,
    condition,
    coolDownPeriod: asFiniteNumber(src.coolDownPeriod),
    status,
    failureCount: asFiniteNumber(src.failureCount),
    triggerSemantics,
  };
}

function sanitizeChannel(
  raw: unknown,
  kind: 'speed' | 'ignition',
  expectedWebhookId: string,
): DimoR9WebhookChannelDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  if (src.kind !== kind) return null;
  const webhookId = typeof src.webhookId === 'string' ? src.webhookId : '';
  if (webhookId !== expectedWebhookId || !WEBHOOK_IDS.has(webhookId)) return null;
  const state = OVERALL_STATES.has(src.state as DimoR9WebhookOverallState)
    ? (src.state as DimoR9WebhookOverallState)
    : null;
  if (!state) return null;
  const subscriberTokenIds = sanitizeTokenIdList(src.subscriberTokenIds);
  const expectedSubscriberTokenIds = sanitizeTokenIdList(src.expectedSubscriberTokenIds);
  const alerts = Array.isArray(src.alerts)
    ? src.alerts.map(sanitizeAlert).filter((a): a is DimoR9WebhookAlertDto => a != null)
    : [];
  const healthy = src.healthy === true;
  const definition = src.definition == null ? null : sanitizeDefinition(src.definition);
  if (src.definition != null && definition == null) return null;
  return {
    webhookId,
    kind,
    state,
    healthy,
    definition,
    subscriberTokenIds,
    expectedSubscriberTokenIds,
    subscriberCount: asFiniteNumber(src.subscriberCount) ?? subscriberTokenIds.length,
    alerts,
  };
}

function sanitizeDiagnostics(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  const out: string[] = [];
  for (const line of raw) {
    if (typeof line !== 'string') return null;
    if (KNOWN_DIAGNOSTIC_LINES.has(line)) {
      out.push(line);
      continue;
    }
    if (COHORT_DIAGNOSTIC.test(line)) {
      out.push(line);
      continue;
    }
    return null;
  }
  return out;
}

function sanitizeLastProviderError(
  raw: unknown,
  fallbackState: DimoProviderAccessState,
): DimoR9WebhookHealthDto['lastProviderError'] {
  if (raw == null) return null;
  if (typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const state = PROVIDER_STATES.has(src.state as DimoProviderAccessState)
    ? (src.state as DimoProviderAccessState)
    : fallbackState;
  const at = asIsoOrNull(src.at);
  if (!at) return null;
  return {
    state,
    message: providerDiagnosticCode(state),
    at,
  };
}

function hasDisallowedPrincipalContent(text: string): boolean {
  return /Bearer\s+\S+|userId[=:]|organizationId[=:]|refreshToken|accessToken|membershipRole|platformRole|@[^\s]+/i.test(
    text,
  );
}

function validateHealthyOperationalEvidence(snapshot: DimoR9WebhookHealthDto): boolean {
  if (snapshot.overall !== 'HEALTHY') return true;
  if (snapshot.providerAccessState !== 'OK') return false;
  if (!snapshot.checkedAt) return false;
  if (!snapshot.speed.healthy || !snapshot.ignition.healthy) return false;
  if (snapshot.speed.state !== 'HEALTHY' || snapshot.ignition.state !== 'HEALTHY') return false;
  if (snapshot.speed.webhookId !== R9_SPEED_ID || snapshot.ignition.webhookId !== R9_IGNITION_ID) {
    return false;
  }
  return true;
}

function sanitizeStaleReason(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!STALE_REASONS.has(trimmed)) return null;
  return trimmed;
}

/** OD-P2B-03 — authorization-independent global cache allowlist projection only. */
export function sanitizeR9GlobalCachePayload(input: unknown): DimoR9WebhookHealthDto | null {
  if (!input || typeof input !== 'object') return null;
  const src = input as Record<string, unknown>;
  for (const key of Object.keys(src)) {
    if (!ALLOWED_ROOT_KEYS.has(key as (typeof ALLOWED_ROOT_KEYS extends Set<infer K> ? K : never))) {
      return null;
    }
  }

  const generatedAt = asIsoOrNull(src.generatedAt);
  if (!generatedAt) return null;

  const providerAccessState = PROVIDER_STATES.has(src.providerAccessState as DimoProviderAccessState)
    ? (src.providerAccessState as DimoProviderAccessState)
    : null;
  if (!providerAccessState) return null;

  const overall = OVERALL_STATES.has(src.overall as DimoR9WebhookOverallState)
    ? (src.overall as DimoR9WebhookOverallState)
    : null;
  if (!overall) return null;

  if (src.wakePipelineEvidence !== 'NOT_EVALUATED') return null;
  if (typeof src.isStale !== 'boolean') return null;
  if (typeof src.servedFromCache !== 'boolean') return null;

  const refreshCadenceMs = asRefreshIntervalMs(src.refreshCadenceMs);
  const minManualRefreshIntervalMs = asRefreshIntervalMs(src.minManualRefreshIntervalMs);
  if (refreshCadenceMs == null || minManualRefreshIntervalMs == null) return null;

  const rateLimitRetryAfterMs =
    src.rateLimitRetryAfterMs == null ? null : asFiniteNumber(src.rateLimitRetryAfterMs);

  const cohortRaw = src.cohort;
  if (!cohortRaw || typeof cohortRaw !== 'object') return null;
  const cohortSrc = cohortRaw as Record<string, unknown>;
  const cohort = {
    expectedTokenIds: sanitizeTokenIdList(cohortSrc.expectedTokenIds),
    excludedTokenIds: sanitizeTokenIdList(cohortSrc.excludedTokenIds),
    excludedSubscribedTokenIds: sanitizeTokenIdList(cohortSrc.excludedSubscribedTokenIds),
  };

  const staleReason = sanitizeStaleReason(src.staleReason);

  const speed = sanitizeChannel(src.speed, 'speed', R9_SPEED_ID);
  const ignition = sanitizeChannel(src.ignition, 'ignition', R9_IGNITION_ID);
  if (!speed || !ignition) return null;

  const diagnostics = sanitizeDiagnostics(src.diagnostics);
  if (!diagnostics) return null;

  const lastProviderError = sanitizeLastProviderError(src.lastProviderError, providerAccessState);
  if (src.lastProviderError != null && lastProviderError == null) return null;

  const snapshot: DimoR9WebhookHealthDto = {
    generatedAt,
    checkedAt: asIsoOrNull(src.checkedAt),
    cacheExpiresAt: asIsoOrNull(src.cacheExpiresAt),
    isStale: src.isStale,
    staleReason,
    overall,
    providerAccessState,
    lastSuccessfulProviderCheckAt: asIsoOrNull(src.lastSuccessfulProviderCheckAt),
    lastProviderError,
    refreshCadenceMs,
    minManualRefreshIntervalMs,
    rateLimitRetryAfterMs,
    servedFromCache: src.servedFromCache,
    wakePipelineEvidence: 'NOT_EVALUATED',
    cohort,
    speed,
    ignition,
    diagnostics,
  };

  if (!validateHealthyOperationalEvidence(snapshot)) return null;

  const serialized = JSON.stringify(snapshot);
  if (hasDisallowedPrincipalContent(serialized)) return null;
  return snapshot;
}

export function walkForbiddenPrincipalKeys(value: unknown, hits: string[] = [], path = ''): string[] {
  if (value == null || typeof value !== 'object') return hits;
  if (Array.isArray(value)) {
    value.forEach((item, i) => walkForbiddenPrincipalKeys(item, hits, `${path}[${i}]`));
    return hits;
  }
  const forbidden = [
    'userId',
    'principalId',
    'organizationId',
    'tenantId',
    'email',
    'accessToken',
    'refreshToken',
    'sessionId',
    'membershipRole',
    'platformRole',
  ];
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const full = path ? `${path}.${key}` : key;
    if (forbidden.includes(key)) hits.push(full);
    walkForbiddenPrincipalKeys(child, hits, full);
  }
  return hits;
}