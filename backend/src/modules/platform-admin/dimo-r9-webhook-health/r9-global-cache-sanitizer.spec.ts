import { sanitizeR9GlobalCachePayload, walkForbiddenPrincipalKeys } from './r9-global-cache-sanitizer';

describe('r9-global-cache-sanitizer', () => {
  it('strips forbidden principal keys and redacts canary patterns', () => {
    const input = {
      generatedAt: '2026-01-01T00:00:00.000Z',
      userId: 'principal-should-drop',
      diagnostics: ['Bearer secret-token', 'userId=evil'],
      nested: { organizationId: 'org-1', note: 'email=spy@evil.example' },
    };
    const out = sanitizeR9GlobalCachePayload(input as never);
    expect(walkForbiddenPrincipalKeys(out)).toEqual([]);
    expect(JSON.stringify(out)).not.toMatch(/Bearer secret-token|userId=evil|organizationId|spy@evil/);
    expect(JSON.stringify(out)).toContain('[redacted]');
  });
});