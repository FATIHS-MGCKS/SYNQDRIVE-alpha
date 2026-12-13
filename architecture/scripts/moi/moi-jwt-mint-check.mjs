#!/usr/bin/env node
/**
 * O-05 JWT mint smoke test. Never prints private key material or JWT body.
 */
import { createAppJwt } from './github-app-lib.mjs';

function main() {
  const appId = process.env.MOI_APP_ID;
  const pem = process.env.MOI_APP_PRIVATE_KEY;
  if (!pem || !appId) {
    console.log('moi-jwt-mint-check: SKIP (MOI_APP_PRIVATE_KEY or MOI_APP_ID unset)');
    return;
  }

  const jwt = createAppJwt({ appId, privateKeyPem: pem });
  if (jwt.split('.').length !== 3) {
    throw new Error('JWT structure invalid');
  }
  console.log(`moi-jwt-mint-check: OK app_id=${appId} jwt_len=${jwt.length}`);
}

main();