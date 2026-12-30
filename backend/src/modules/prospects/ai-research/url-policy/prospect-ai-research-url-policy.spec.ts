import {
  assessProspectResearchRedirectChain,
  assessProspectResearchUrl,
  isBlockedIpLiteral,
  PRS_AI_RESEARCH_URL_POLICY,
} from './prospect-ai-research-url-policy';

describe('prospect-ai-research-url-policy', () => {
  it('allows public https URLs', () => {
    const d = assessProspectResearchUrl('https://example.com/about');
    expect(d).toEqual({
      allowed: true,
      normalizedUrl: 'https://example.com/about',
    });
  });

  it('denies non-http(s) schemes', () => {
    expect(assessProspectResearchUrl('file:///etc/passwd').allowed).toBe(false);
    expect(assessProspectResearchUrl('ftp://example.com')).toMatchObject({
      allowed: false,
      code: 'SCHEME_NOT_ALLOWED',
    });
  });

  it('denies credentials in URL (SSRF bypass vector)', () => {
    const d = assessProspectResearchUrl('http://user:pass@example.com/');
    expect(d).toMatchObject({ allowed: false, code: 'CREDENTIALS_IN_URL' });
  });

  it('denies loopback and RFC1918 literals', () => {
    for (const url of [
      'http://127.0.0.1/',
      'http://10.0.0.1/',
      'http://192.168.0.1/',
      'http://172.16.0.1/',
    ]) {
      const d = assessProspectResearchUrl(url);
      expect(d.allowed).toBe(false);
      expect(d).toMatchObject({ code: 'IP_BLOCKED' });
    }
  });

  it('denies link-local and metadata targets', () => {
    const metadataIp = assessProspectResearchUrl(
      'http://169.254.169.254/latest/meta-data/',
    );
    expect(metadataIp.allowed).toBe(false);
    expect(['IP_BLOCKED', 'HOST_BLOCKED']).toContain(
      metadataIp.allowed === false ? metadataIp.code : '',
    );
    expect(assessProspectResearchUrl('http://metadata.google.internal/')).toMatchObject({
      allowed: false,
      code: 'HOST_BLOCKED',
    });
  });

  it('denies localhost hostnames', () => {
    expect(assessProspectResearchUrl('https://localhost/admin')).toMatchObject({
      allowed: false,
      code: 'HOST_BLOCKED',
    });
  });

  it('denies ambiguous leading-zero IPv4 octets', () => {
    expect(isBlockedIpLiteral('010.0.0.1')).toBe(true);
  });

  it('denies IPv6 literal URLs (bracketed hostname)', () => {
    for (const url of [
      'http://[::1]/',
      'http://[::ffff:127.0.0.1]/',
      'http://[::ffff:169.254.169.254]/',
      'http://[fe80::1]/',
      'http://[fc00::1]/',
      'http://[fd12::1]/',
    ]) {
      const d = assessProspectResearchUrl(url);
      expect(d.allowed).toBe(false);
      expect(d).toMatchObject({ code: 'IP_BLOCKED' });
    }
  });

  it('denies IPv6 mapped and link-local forms without URL brackets', () => {
    expect(isBlockedIpLiteral('::ffff:7f00:1')).toBe(true);
    expect(isBlockedIpLiteral('::ffff:a9fe:a9fe')).toBe(true);
    expect(isBlockedIpLiteral('fe90::1')).toBe(true);
  });

  it('allows public IPv6 literals', () => {
    expect(assessProspectResearchUrl('https://[2001:db8::1]/')).toMatchObject({
      allowed: true,
    });
  });

  it('revalidates each redirect hop and enforces hop limit', () => {
    const ok = assessProspectResearchRedirectChain([
      'https://a.example/',
      'https://b.example/',
    ]);
    expect(ok.allowed).toBe(true);

    const badHop = assessProspectResearchRedirectChain([
      'https://a.example/',
      'http://127.0.0.1/',
    ]);
    expect(badHop.allowed).toBe(false);

    const hops = Array.from(
      { length: PRS_AI_RESEARCH_URL_POLICY.maxRedirectHops + 2 },
      (_, i) => `https://hop${i}.example/`,
    );
    expect(assessProspectResearchRedirectChain(hops)).toMatchObject({
      allowed: false,
      code: 'REDIRECT_LIMIT_EXCEEDED',
    });
  });
});