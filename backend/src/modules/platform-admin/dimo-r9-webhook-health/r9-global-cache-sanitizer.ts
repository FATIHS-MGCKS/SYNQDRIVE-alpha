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

const SAFE_TEXT = /^[\w\s.:;,\-äöüÄÖÜß()+/]{0,240}$/u;
const SAFE_ALERT_CODE = /^[A-Z0-9_]{1,64}$/;

const KNOWN_DIAGNOSTIC_LINES = new Set([
  'DIMO Webhook-Liste nicht lesbar.',
  'Speed-Webhook-Abonnements nicht lesbar.',
  'Ignition-Webhook-Abonnements nicht lesbar.',
  'DIMO konnte nicht abgefragt werden.',
  'Ungültige R9-Cohort-Konfiguration — Provider-Paritätsprüfung ausgesetzt.',
]);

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

function asSafeShortText(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed || !SAFE_TEXT.test(trimmed)) return fallback;
  if (/Bearer\s+\S+|@[^\s]+|userId[=:]|organizationId[=:]|refreshToken|accessToken/i.test(trimmed)) {
    return fallback;
  }
  return trimmed.slice(0, 240);
}

function asOptionalSafeText(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || !SAFE_TEXT.test(trimmed)) return null;
  if (/Bearer\s+\S+|@[^\s]+|userId[=:]|organizationId[=:]|refreshToken|accessToken/i.test(trimmed)) {
    return null;
  }
  return trimmed.slice(0, 240);
}

function sanitizeTokenIdList(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => (typeof entry === 'number' && Number.isFinite(entry) ? Math.trunc(entry) : null))
    .filter((entry): entry is number => entry != null);
}

function sanitizeAlert(raw: unknown): DimoR9WebhookAlertDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const code = typeof src.code === 'string' && SAFE_ALERT_CODE.test(src.code) ? src.code : 'R9_ALERT_REDACTED';
  const severity = asSafeShortText(src.severity, 'UNKNOWN');
  const out: DimoR9WebhookAlertDto = { code, severity };
  const field = asSafeShortText(src.field, '');
  if (field) out.field = field;
  const status = asSafeShortText(src.status, '');
  if (status) out.status = status;
  const failureCount = asFiniteNumber(src.failureCount);
  if (failureCount != null) out.failureCount = failureCount;
  const tokenId = asFiniteNumber(src.tokenId);
  if (tokenId != null) out.tokenId = Math.trunc(tokenId);
  const expected = sanitizeTokenIdList(src.expected);
  if (expected.length) out.expected = expected;
  const actual = sanitizeTokenIdList(src.actual);
  if (actual.length) out.actual = actual;
  const httpStatus = asFiniteNumber(src.httpStatus);
  if (httpStatus != null) out.httpStatus = httpStatus;
  return out;
}

function sanitizeDefinition(raw: unknown): DimoR9WebhookDefinitionDto | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  if (src.id == null) return null;
  const id = String(src.id).slice(0, 128);
  const stableId = asSafeShortText(src.stableId, id.slice(0, 12));
  return {
    id,
    stableId,
    displayName: asOptionalSafeText(src.displayName),
    metricName: asOptionalSafeText(src.metricName),
    service: asOptionalSafeText(src.service),
    condition: asOptionalSafeText(src.condition),
    coolDownPeriod: asFiniteNumber(src.coolDownPeriod),
    status: asOptionalSafeText(src.status),
    failureCount: asFiniteNumber(src.failureCount),
    triggerSemantics: asSafeShortText(src.triggerSemantics, 'DIMO Vehicle Trigger'),
  };
}

function sanitizeChannel(raw: unknown, kind: 'speed' | 'ignition', defaultWebhookId: string): DimoR9WebhookChannelDto {
  if (!raw || typeof raw !== 'object') {
    return {
      webhookId: defaultWebhookId,
      kind,
      state: 'UNKNOWN',
      healthy: false,
      definition: null,
      subscriberTokenIds: [],
      expectedSubscriberTokenIds: [],
      subscriberCount: 0,
      alerts: [],
    };
  }
  const src = raw as Record<string, unknown>;
  const state = OVERALL_STATES.has(src.state as DimoR9WebhookOverallState)
    ? (src.state as DimoR9WebhookOverallState)
    : 'UNKNOWN';
  const subscriberTokenIds = sanitizeTokenIdList(src.subscriberTokenIds);
  const expectedSubscriberTokenIds = sanitizeTokenIdList(src.expectedSubscriberTokenIds);
  const alerts = Array.isArray(src.alerts)
    ? src.alerts.map(sanitizeAlert).filter((a): a is DimoR9WebhookAlertDto => a != null)
    : [];
  return {
    webhookId: asSafeShortText(src.webhookId, defaultWebhookId),
    kind,
    state,
    healthy: src.healthy === true,
    definition: sanitizeDefinition(src.definition),
    subscriberTokenIds,
    expectedSubscriberTokenIds,
    subscriberCount:
      asFiniteNumber(src.subscriberCount) ?? subscriberTokenIds.length,
    alerts,
  };
}

function sanitizeDiagnostics(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const line of raw) {
    if (typeof line !== 'string') continue;
    if (KNOWN_DIAGNOSTIC_LINES.has(line)) {
      out.push(line);
      continue;
    }
    if (line.startsWith('cohort:') && SAFE_TEXT.test(line)) {
      out.push(line.slice(0, 240));
      continue;
    }
    if (SAFE_TEXT.test(line) && !/Bearer|@|userId|organizationId|refreshToken|accessToken/i.test(line)) {
      out.push(line.slice(0, 240));
    }
  }
  return out;
}

function sanitizeLastProviderError(
  raw: unknown,
  fallbackState: DimoProviderAccessState,
): DimoR9WebhookHealthDto['lastProviderError'] {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const state = PROVIDER_STATES.has(src.state as DimoProviderAccessState)
    ? (src.state as DimoProviderAccessState)
    : fallbackState;
  const at = asIsoOrNull(src.at) ?? new Date().toISOString();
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

/** OD-P2B-03 — authorization-independent global cache allowlist projection only. */
export function sanitizeR9GlobalCachePayload(input: unknown): DimoR9WebhookHealthDto | null {
  if (!input || typeof input !== 'object') return null;
  const src = input as Record<string, unknown>;
  for (const key of Object.keys(src)) {
    if (!ALLOWED_ROOT_KEYS.has(key as (typeof ALLOWED_ROOT_KEYS extends Set<infer K> ? K : never))) {
      return null;
    }
  }
  const providerAccessState = PROVIDER_STATES.has(src.providerAccessState as DimoProviderAccessState)
    ? (src.providerAccessState as DimoProviderAccessState)
    : 'UNKNOWN';
  const overall = OVERALL_STATES.has(src.overall as DimoR9WebhookOverallState)
    ? (src.overall as DimoR9WebhookOverallState)
    : 'UNKNOWN';
  const cohortRaw = src.cohort;
  if (!cohortRaw || typeof cohortRaw !== 'object') return null;
  const cohortSrc = cohortRaw as Record<string, unknown>;
  const cohort = {
    expectedTokenIds: sanitizeTokenIdList(cohortSrc.expectedTokenIds),
    excludedTokenIds: sanitizeTokenIdList(cohortSrc.excludedTokenIds),
    excludedSubscribedTokenIds: sanitizeTokenIdList(cohortSrc.excludedSubscribedTokenIds),
  };

  const snapshot: DimoR9WebhookHealthDto = {
    generatedAt: asIsoOrNull(src.generatedAt) ?? new Date().toISOString(),
    checkedAt: asIsoOrNull(src.checkedAt),
    cacheExpiresAt: asIsoOrNull(src.cacheExpiresAt),
    isStale: src.isStale === true,
    staleReason: src.staleReason != null ? asSafeShortText(src.staleReason, 'stale') : null,
    overall,
    providerAccessState,
    lastSuccessfulProviderCheckAt: asIsoOrNull(src.lastSuccessfulProviderCheckAt),
    lastProviderError: sanitizeLastProviderError(src.lastProviderError, providerAccessState),
    refreshCadenceMs: asFiniteNumber(src.refreshCadenceMs) ?? 60_000,
    minManualRefreshIntervalMs: asFiniteNumber(src.minManualRefreshIntervalMs) ?? 60_000,
    rateLimitRetryAfterMs: asFiniteNumber(src.rateLimitRetryAfterMs),
    servedFromCache: src.servedFromCache === true,
    wakePipelineEvidence: 'NOT_EVALUATED',
    cohort,
    speed: sanitizeChannel(src.speed, 'speed', 'r9-speed-webhook'),
    ignition: sanitizeChannel(src.ignition, 'ignition', 'r9-ignition-webhook'),
    diagnostics: sanitizeDiagnostics(src.diagnostics),
  };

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