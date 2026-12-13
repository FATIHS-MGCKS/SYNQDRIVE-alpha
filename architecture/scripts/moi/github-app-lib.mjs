/**
 * GitHub App JWT + installation token helpers (LITE-03).
 * Never log private keys, JWTs, or installation tokens.
 */
import crypto from 'node:crypto';

const GITHUB_API = 'https://api.github.com';

export function base64Url(input) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

/**
 * @param {{ appId: string, privateKeyPem: string, nowSeconds?: number }} opts
 * @returns {string}
 */
export function createAppJwt({ appId, privateKeyPem, nowSeconds }) {
  if (!appId || !privateKeyPem) {
    throw new Error('appId and privateKeyPem required');
  }
  const now = nowSeconds ?? Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({ iat: now - 60, exp: now + 600, iss: String(appId) }),
  );
  const signingInput = `${header}.${payload}`;
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(signingInput);
  sign.end();
  const signature = base64Url(sign.sign(privateKeyPem));
  return `${signingInput}.${signature}`;
}

/**
 * @param {string} jwt
 * @param {RequestInit} [init]
 */
export async function githubAppFetch(jwt, path, init = {}) {
  const url = path.startsWith('http') ? path : `${GITHUB_API}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: `Bearer ${jwt}`,
      ...init.headers,
    },
  });
  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} ${path}: ${body.message || text}`);
  }
  return body;
}

/**
 * @param {string} jwt
 * @param {string|number} installationId
 * @returns {Promise<{ token: string, expires_at: string }>}
 */
export async function createInstallationAccessToken(jwt, installationId) {
  const data = await githubAppFetch(
    jwt,
    `/app/installations/${installationId}/access_tokens`,
    { method: 'POST', body: '{}' },
  );
  if (!data.token || !data.expires_at) {
    throw new Error('installation token response missing token or expires_at');
  }
  return { token: data.token, expires_at: data.expires_at };
}

/**
 * @param {string} installationToken
 * @param {string} path
 */
export async function githubInstallationFetch(installationToken, path, init = {}) {
  const url = path.startsWith('http') ? path : `${GITHUB_API}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      Authorization: `Bearer ${installationToken}`,
      ...init.headers,
    },
  });
  const text = await res.text();
  let body;
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status} ${path}: ${body.message || text}`);
  }
  return body;
}