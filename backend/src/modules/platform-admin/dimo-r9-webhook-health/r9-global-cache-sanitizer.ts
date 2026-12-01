import type { DimoR9WebhookHealthDto } from './dimo-r9-webhook-health.types';

const FORBIDDEN_CACHE_KEYS = new Set([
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
]);

/** Sensitive canaries that must never appear in cross-tenant global cache entries. */
const CANARY_PATTERNS: RegExp[] = [
  /Bearer\s+\S+/gi,
  /\buserId[=:]\s*["']?[\w-]+/gi,
  /\borganizationId[=:]\s*["']?[\w-]+/gi,
  /\bemail[=:]\s*[^\s"']+@[^\s"']+/gi,
];

function redactSensitiveStrings(input: string): string {
  let out = input;
  for (const pattern of CANARY_PATTERNS) {
    out = out.replace(pattern, '[redacted]');
  }
  return out;
}

function deepSanitize(value: unknown): unknown {
  if (value == null) return value;
  if (typeof value === 'string') {
    return redactSensitiveStrings(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => deepSanitize(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_CACHE_KEYS.has(key)) continue;
      out[key] = deepSanitize(child);
    }
    return out;
  }
  return value;
}

/** OD-P2B-03 — authorization-independent global cache payload only. */
export function sanitizeR9GlobalCachePayload(snapshot: DimoR9WebhookHealthDto): DimoR9WebhookHealthDto {
  return deepSanitize(snapshot) as DimoR9WebhookHealthDto;
}

export function walkForbiddenPrincipalKeys(value: unknown, hits: string[] = [], path = ''): string[] {
  if (value == null || typeof value !== 'object') return hits;
  if (Array.isArray(value)) {
    value.forEach((item, i) => walkForbiddenPrincipalKeys(item, hits, `${path}[${i}]`));
    return hits;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const full = path ? `${path}.${key}` : key;
    if (FORBIDDEN_CACHE_KEYS.has(key)) hits.push(full);
    walkForbiddenPrincipalKeys(child, hits, full);
  }
  return hits;
}