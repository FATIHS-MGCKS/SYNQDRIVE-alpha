import { isIP } from 'node:net';

/** Bounds for PRS known-URL fetch / redirect validation (OP-002 / CAPABILITY-B). */
export const PRS_AI_RESEARCH_URL_POLICY = {
  allowedSchemes: new Set(['http:', 'https:']),
  /** Initial URL + redirect hops — each hop revalidated. */
  maxRedirectHops: 5,
  maxUrlLength: 2048,
} as const;

export type ProspectResearchUrlDenyCode =
  | 'INVALID_URL'
  | 'SCHEME_NOT_ALLOWED'
  | 'CREDENTIALS_IN_URL'
  | 'HOST_MISSING'
  | 'HOST_BLOCKED'
  | 'IP_BLOCKED'
  | 'URL_TOO_LONG'
  | 'REDIRECT_LIMIT_EXCEEDED';

export type ProspectResearchUrlPolicyDecision =
  | { allowed: true; normalizedUrl: string }
  | { allowed: false; code: ProspectResearchUrlDenyCode; detail?: string };

const BLOCKED_HOST_SUFFIXES = ['.local', '.internal', '.localhost'] as const;

const BLOCKED_HOST_EXACT = new Set([
  'localhost',
  'metadata',
  'metadata.google.internal',
  '169.254.169.254',
]);

function normalizeHostname(host: string): string {
  return host.replace(/\.$/, '').toLowerCase();
}

function ipv4OctetsFromString(host: string): number[] | null {
  if (isIP(host) !== 4) return null;
  const parts = host.split('.');
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    if (part.length > 1 && part.startsWith('0')) return null;
    const n = Number.parseInt(part, 10);
    if (n < 0 || n > 255) return null;
    octets.push(n);
  }
  return octets;
}

function isPrivateOrReservedIpv4(octets: number[]): boolean {
  const [a, b] = octets;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true;
  return false;
}

/** Returns true when the IP literal must not be fetched (SSRF deny list). */
export function isBlockedIpLiteral(ip: string): boolean {
  const version = isIP(ip);
  if (version === 4) {
    const octets = ipv4OctetsFromString(ip);
    if (!octets) return true;
    return isPrivateOrReservedIpv4(octets);
  }
  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true;
    if (lower.startsWith('fe80')) return true;
    const mapped = lower.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped?.[1]) return isBlockedIpLiteral(mapped[1]);
    return false;
  }
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const hostNorm = normalizeHostname(hostname);
  if (BLOCKED_HOST_EXACT.has(hostNorm)) return true;
  for (const suffix of BLOCKED_HOST_SUFFIXES) {
    if (hostNorm === suffix.slice(1) || hostNorm.endsWith(suffix)) return true;
  }
  return false;
}

/** Synchronous admission for a single untrusted URL (no DNS lookup). */
export function assessProspectResearchUrl(
  raw: string,
): ProspectResearchUrlPolicyDecision {
  const trimmed = raw.trim();
  if (trimmed.length > PRS_AI_RESEARCH_URL_POLICY.maxUrlLength) {
    return { allowed: false, code: 'URL_TOO_LONG' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { allowed: false, code: 'INVALID_URL' };
  }

  if (!PRS_AI_RESEARCH_URL_POLICY.allowedSchemes.has(parsed.protocol)) {
    return { allowed: false, code: 'SCHEME_NOT_ALLOWED' };
  }

  if (parsed.username || parsed.password) {
    return { allowed: false, code: 'CREDENTIALS_IN_URL' };
  }

  const host = parsed.hostname;
  if (!host) {
    return { allowed: false, code: 'HOST_MISSING' };
  }

  if (isBlockedHostname(host)) {
    return { allowed: false, code: 'HOST_BLOCKED', detail: normalizeHostname(host) };
  }

  const ipVersion = isIP(host);
  if (ipVersion !== 0 && isBlockedIpLiteral(host)) {
    return { allowed: false, code: 'IP_BLOCKED', detail: host };
  }

  return { allowed: true, normalizedUrl: parsed.href };
}

/**
 * Validates every hop in a redirect chain (inclusive). Fails closed when hop count
 * exceeds {@link PRS_AI_RESEARCH_URL_POLICY.maxRedirectHops}.
 */
export function assessProspectResearchRedirectChain(
  urls: readonly string[],
  maxHops: number = PRS_AI_RESEARCH_URL_POLICY.maxRedirectHops,
): ProspectResearchUrlPolicyDecision {
  if (urls.length === 0) {
    return { allowed: false, code: 'INVALID_URL', detail: 'empty_chain' };
  }

  if (urls.length > maxHops + 1) {
    return { allowed: false, code: 'REDIRECT_LIMIT_EXCEEDED' };
  }

  let lastAllowed: ProspectResearchUrlPolicyDecision = {
    allowed: false,
    code: 'INVALID_URL',
  };

  for (const raw of urls) {
    const decision = assessProspectResearchUrl(raw);
    if (!decision.allowed) return decision;
    lastAllowed = decision;
  }

  return lastAllowed;
}