import test from 'node:test';
import assert from 'node:assert/strict';
import { assertIntegrationCandidateCertified } from './integration-candidate-certify.mjs';

test('assertIntegrationCandidateCertified requires static verification', () => {
  const saved = process.env.MOI_BLOCK_UNCERTIFIED_CANDIDATE;
  process.env.MOI_BLOCK_UNCERTIFIED_CANDIDATE = '1';
  try {
    assert.throws(() =>
      assertIntegrationCandidateCertified({
        verification: 'NOT_RUN_INTEGRATION_CI',
        mandatory_ci_verified: false,
        integration_static_verified: false,
      }),
    );
    assert.doesNotThrow(() =>
      assertIntegrationCandidateCertified({
        verification: 'NOT_RUN_INTEGRATION_CI',
        mandatory_ci_verified: false,
        integration_static_verified: true,
      }),
    );
  } finally {
    if (saved === undefined) delete process.env.MOI_BLOCK_UNCERTIFIED_CANDIDATE;
    else process.env.MOI_BLOCK_UNCERTIFIED_CANDIDATE = saved;
  }
});

test('MOI_REQUIRE_INTEGRATION_CANDIDATE_CI blocks without check-run success', () => {
  const savedBlock = process.env.MOI_BLOCK_UNCERTIFIED_CANDIDATE;
  const savedReq = process.env.MOI_REQUIRE_INTEGRATION_CANDIDATE_CI;
  process.env.MOI_BLOCK_UNCERTIFIED_CANDIDATE = '1';
  process.env.MOI_REQUIRE_INTEGRATION_CANDIDATE_CI = '1';
  try {
    assert.throws(() =>
      assertIntegrationCandidateCertified({
        verification: 'NOT_RUN_INTEGRATION_CI',
        mandatory_ci_verified: false,
        integration_static_verified: true,
      }),
    );
    assert.doesNotThrow(() =>
      assertIntegrationCandidateCertified({
        verification: 'INTEGRATION_CHECK_RUN_SUCCESS',
        mandatory_ci_verified: true,
        integration_static_verified: true,
      }),
    );
  } finally {
    if (savedBlock === undefined) delete process.env.MOI_BLOCK_UNCERTIFIED_CANDIDATE;
    else process.env.MOI_BLOCK_UNCERTIFIED_CANDIDATE = savedBlock;
    if (savedReq === undefined) delete process.env.MOI_REQUIRE_INTEGRATION_CANDIDATE_CI;
    else process.env.MOI_REQUIRE_INTEGRATION_CANDIDATE_CI = savedReq;
  }
});