#!/usr/bin/env node
/**
 * O-05 JWT mint smoke test. Never prints private key material.
 */
import crypto from 'node:crypto';

function base64Url(buf) {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function main() {
  const appId = process.env.MOI_APP_ID;
  const pem = process.env.MOI_APP_PRIVATE_KEY;
  if (!pem || !appId) {
    console.log('moi-jwt-mint-check: SKIP (MOI_APP_PRIVATE_KEY or MOI_APP_ID unset)');
    return;
  }

  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({ iat: now - 60, exp: now + 600, iss: appId }),
  );
  const signingInput = `${header}.${payload}`;
  const sign = crypto.createSign('RSA-SHA256');
  sign.update(signingInput);
  sign.end();
  const signature = base64Url(sign.sign(pem));
  const jwt = `${signingInput}.${signature}`;
  if (jwt.split('.').length !== 3) {
    throw new Error('JWT structure invalid');
  }
  console.log(`moi-jwt-mint-check: OK app_id=${appId} jwt_len=${jwt.length}`);
}

main();