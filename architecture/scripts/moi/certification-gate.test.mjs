import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHeadCertificationAttestation } from './certification-gate.mjs';

test('head certification fixture mode skips live checks', () => {
  const att = buildHeadCertificationAttestation('a'.repeat(40), { fixtureMode: true });
  assert.equal(att.verification, 'FIXTURE_SKIP');
  assert.equal(att.mandatory_ci_verified, false);
});