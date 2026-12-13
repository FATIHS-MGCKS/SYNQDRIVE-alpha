import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import { createAppJwt } from './github-app-lib.mjs';

function generatePem() {
  const { privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  return privateKey.export({ type: 'pkcs1', format: 'pem' });
}

test('createAppJwt returns three segments', () => {
  const pem = generatePem();
  const jwt = createAppJwt({ appId: '6189506', privateKeyPem: pem, nowSeconds: 1_700_000_000 });
  assert.equal(jwt.split('.').length, 3);
});