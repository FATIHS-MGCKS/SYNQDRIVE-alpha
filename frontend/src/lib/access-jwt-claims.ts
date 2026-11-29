/**
 * Client-side access JWT payload read for session continuity checks only — not authorization.
 */
export type AccessJwtContinuityClaims = {
  sub: string;
  tokenFamily: string;
};

function base64UrlToJson(segment: string): unknown | null {
  try {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const pad = padded.length % 4 === 0 ? '' : '='.repeat(4 - (padded.length % 4));
    return JSON.parse(atob(`${padded}${pad}`));
  } catch {
    return null;
  }
}

export function readAccessJwtContinuityClaims(accessToken: string): AccessJwtContinuityClaims | null {
  const parts = accessToken.split('.');
  if (parts.length < 2) return null;
  const payload = base64UrlToJson(parts[1]!);
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  const sub = typeof record.sub === 'string' ? record.sub : '';
  const tokenFamily =
    typeof record.tokenFamily === 'string'
      ? record.tokenFamily
      : typeof record.token_family === 'string'
        ? record.token_family
        : '';
  if (!sub.trim()) return null;
  return { sub: sub.trim(), tokenFamily: tokenFamily.trim() };
}

/** Vitest / Playwright synthetic JWT (not signed — continuity parsing only). */
export function buildSyntheticAccessJwt(sub: string, tokenFamily: string, suffix = 'e2e'): string {
  const header = btoa(JSON.stringify({ alg: 'none', typ: 'JWT' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const payload = btoa(JSON.stringify({ sub, tokenFamily, sfx: suffix }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${payload}.sig`;
}