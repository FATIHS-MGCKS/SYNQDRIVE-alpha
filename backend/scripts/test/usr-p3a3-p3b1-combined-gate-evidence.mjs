#!/usr/bin/env node
/**
 * Fail-closed validator for combined USR-P3A.3 + USR-P3B.1 + USR-P3B.2 (+ optional USR-P3B.3) product gate attestation.
 */
import { loadSuiteManifest as loadP3aManifest } from './usr-p3a3-postgres-gate-evidence.mjs';
import { loadSuiteManifest as loadP3b1Manifest } from './usr-p3b1-postgres-gate-evidence.mjs';
import { loadSuiteManifest as loadP3b2Manifest } from './usr-p3b2-postgres-gate-evidence.mjs';
import { loadSuiteManifest as loadP3b3Manifest } from './usr-p3b3-postgres-gate-evidence.mjs';

function fail(msg) {
  const err = new Error(msg);
  err.code = 'COMBINED_GATE_FAIL';
  throw err;
}

function parseKvLines(text) {
  const out = {};
  for (const line of String(text).split('\n')) {
    const m = /^([A-Z0-9_]+)=(.+)$/.exec(line.trim());
    if (m) out[m[1]] = m[2];
  }
  return out;
}

function assertFiniteNonNegInt(value, label) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n) {
    fail(`${label} invalid: ${value}`);
  }
  return n;
}

function requireExecutedSuiteFields(data, segment, mandatoryFourSegment) {
  if (data.EXECUTED_SUITE_COUNT == null || data.EXECUTED_SUITE_COUNT === '') {
    fail(`${segment} EXECUTED_SUITE_COUNT missing`);
  }
  if (mandatoryFourSegment) {
    if (data.PASSED_SUITE_COUNT == null || data.PASSED_SUITE_COUNT === '') {
      fail(`${segment} PASSED_SUITE_COUNT missing`);
    }
    if (String(data.PASSED_SUITE_COUNT) !== String(data.EXECUTED_SUITE_COUNT)) {
      fail(`${segment} PASSED_SUITE_COUNT must equal EXECUTED_SUITE_COUNT`);
    }
  }
}

export function validateCombinedGateEvidence(input) {
  const {
    testedCodeSha,
    p3aEvidenceText,
    p3b1EvidenceText,
    p3b1ChildMarkerPresent,
    p3b1ManifestVerified,
    p3b2EvidenceText,
    p3b2ChildMarkerPresent,
    p3b2ManifestVerified,
    p3b3EvidenceText,
    p3b3ChildMarkerPresent,
    p3b3ManifestVerified,
    mandatoryFourSegmentCertification = false,
    allowThreeSegmentHistoricalValidation = false,
  } = input;

  const requireP3b2 = p3b2EvidenceText != null && String(p3b2EvidenceText).trim() !== '';
  const requireP3b3 = p3b3EvidenceText != null && String(p3b3EvidenceText).trim() !== '';

  if (mandatoryFourSegmentCertification) {
    if (!requireP3b2 || !requireP3b3) {
      fail('four-segment certification requires P3B.2 and P3B.3 structured evidence');
    }
    if (!p3b2ChildMarkerPresent || !p3b3ChildMarkerPresent) {
      fail('four-segment certification requires P3B.2 and P3B.3 execution markers');
    }
    if (p3b2ManifestVerified !== 'YES' || p3b3ManifestVerified !== 'YES') {
      fail('four-segment certification requires manifest verification for P3B.2 and P3B.3');
    }
  }

  if (!p3b1ChildMarkerPresent) fail('USR_P3B1_PG_EXECUTED marker missing from child gate');
  if (p3b1ManifestVerified !== 'YES') fail('P3B1_MANIFEST_VERIFIED must be YES');
  if (requireP3b2 || mandatoryFourSegmentCertification) {
    if (!requireP3b2) fail('P3B.2 structured evidence missing');
    if (!p3b2ChildMarkerPresent) fail('USR_P3B2_PG_EXECUTED marker missing from child gate');
    if (p3b2ManifestVerified !== 'YES') fail('P3B2_MANIFEST_VERIFIED must be YES');
  }
  if (requireP3b3 || mandatoryFourSegmentCertification) {
    if (!requireP3b3) fail('P3B.3 structured evidence missing');
    if (!requireP3b2) fail('P3B.3 segment requires P3B.2 evidence');
    if (!p3b3ChildMarkerPresent) fail('USR_P3B3_PG_EXECUTED marker missing from child gate');
    if (p3b3ManifestVerified !== 'YES') fail('P3B3_MANIFEST_VERIFIED must be YES');
  }

  const p3a = parseKvLines(p3aEvidenceText);
  const p3b1 = parseKvLines(p3b1EvidenceText);

  const p3aManifest = loadP3aManifest();
  const p3b1Manifest = loadP3b1Manifest();
  const p3b2Manifest = requireP3b2 ? loadP3b2Manifest() : null;
  const p3b3Manifest = requireP3b3 ? loadP3b3Manifest() : null;

  const p3aExpected = p3aManifest.suites.length;
  const p3b1Expected = p3b1Manifest.suites.length;
  const p3b2Expected = p3b2Manifest?.suites.length ?? 0;
  const p3b3Expected = p3b3Manifest?.suites.length ?? 0;

  const requiredSha = testedCodeSha?.trim();
  if (!requiredSha || requiredSha.length !== 40 || !/^[0-9a-f]+$/.test(requiredSha)) {
    fail('testedCodeSha must be full 40-char hex');
  }

  for (const [segment, data] of [
    ['P3A', p3a],
    ['P3B.1', p3b1],
  ]) {
    requireExecutedSuiteFields(data, segment, mandatoryFourSegmentCertification);
    if (!data.TESTED_CODE_SHA) fail(`${segment} TESTED_CODE_SHA missing`);
    if (data.TOTAL_PASSED_TESTS == null || data.TOTAL_PASSED_TESTS === '') {
      fail(`${segment} TOTAL_PASSED_TESTS missing`);
    }
    if (data.TOTAL_SKIPPED_REQUIRED_TESTS == null || data.TOTAL_SKIPPED_REQUIRED_TESTS === '') {
      fail(`${segment} TOTAL_SKIPPED_REQUIRED_TESTS missing`);
    }
    if (data.TESTED_CODE_SHA !== requiredSha) fail(`${segment} testedCodeSha mismatch`);
    if (Number(data.GATE_EXIT_CODE ?? 1) !== 0) fail(`${segment} gate exit nonzero`);
    if (data.REQUIRED_SKIP_VETO !== 'PASS') fail(`${segment} REQUIRED_SKIP_VETO`);
  }

  const p3aExecuted = assertFiniteNonNegInt(p3a.EXECUTED_SUITE_COUNT, 'P3A EXECUTED_SUITE_COUNT');
  const p3b1Executed = assertFiniteNonNegInt(p3b1.EXECUTED_SUITE_COUNT, 'P3B.1 EXECUTED_SUITE_COUNT');
  const p3aPassed = assertFiniteNonNegInt(p3a.TOTAL_PASSED_TESTS, 'P3A TOTAL_PASSED_TESTS');
  const p3b1Passed = assertFiniteNonNegInt(p3b1.TOTAL_PASSED_TESTS, 'P3B.1 TOTAL_PASSED_TESTS');
  const p3aSkips = assertFiniteNonNegInt(p3a.TOTAL_SKIPPED_REQUIRED_TESTS, 'P3A skips');
  const p3b1Skips = assertFiniteNonNegInt(p3b1.TOTAL_SKIPPED_REQUIRED_TESTS, 'P3B.1 skips');

  if (p3aExecuted < 11 || p3aExpected < 11) fail('P3A suite count below baseline');
  if (p3b1Executed < 9 || p3b1Expected < 9) fail('P3B.1 suite count below baseline');
  if (p3aPassed < 119) fail('P3A passed tests below baseline');
  if (p3b1Passed < 85) fail('P3B.1 passed tests below baseline');
  if (p3aSkips !== 0 || p3b1Skips !== 0) fail('required skip veto');

  let p3b2Executed = 0;
  let p3b2Passed = 0;
  let p3b2Skips = 0;
  let p3b2ManifestVerifiedOut = 'N/A';

  if (requireP3b2) {
    const p3b2 = parseKvLines(p3b2EvidenceText);
    if (p3b2.EXECUTED_SUITE_COUNT == null || p3b2.EXECUTED_SUITE_COUNT === '') {
      fail('P3B.2 EXECUTED_SUITE_COUNT missing');
    }
    if (!p3b2.TESTED_CODE_SHA) fail('P3B.2 TESTED_CODE_SHA missing');
    if (p3b2.TESTED_CODE_SHA !== requiredSha) fail('P3B.2 testedCodeSha mismatch');
    if (Number(p3b2.GATE_EXIT_CODE ?? 1) !== 0) fail('P3B.2 gate exit nonzero');
    if (p3b2.REQUIRED_SKIP_VETO !== 'PASS') fail('P3B.2 REQUIRED_SKIP_VETO');
    if (p3b2.MANIFEST_VERIFIED !== 'YES') fail('P3B.2 MANIFEST_VERIFIED must be YES');

    p3b2Executed = assertFiniteNonNegInt(p3b2.EXECUTED_SUITE_COUNT, 'P3B.2 EXECUTED_SUITE_COUNT');
    p3b2Passed = assertFiniteNonNegInt(p3b2.TOTAL_PASSED_TESTS, 'P3B.2 TOTAL_PASSED_TESTS');
    p3b2Skips = assertFiniteNonNegInt(
      p3b2.TOTAL_SKIPPED_REQUIRED_TESTS,
      'P3B.2 TOTAL_SKIPPED_REQUIRED_TESTS',
    );
    requireExecutedSuiteFields(p3b2, 'P3B.2', mandatoryFourSegmentCertification);
    if (p3b2Executed < 12 || p3b2Expected < 12) fail('P3B.2 suite count below baseline');
    if (p3b2Passed < 63) fail('P3B.2 passed tests below baseline');
    if (p3b2Skips !== 0) fail('P3B.2 required skip veto');
    p3b2ManifestVerifiedOut = p3b2ManifestVerified ?? 'YES';
  }

  let p3b3Executed = 0;
  let p3b3Passed = 0;
  let p3b3Skips = 0;
  let p3b3ManifestVerifiedOut = 'N/A';

  if (requireP3b3) {
    const p3b3 = parseKvLines(p3b3EvidenceText);
    if (p3b3.EXECUTED_SUITE_COUNT == null || p3b3.EXECUTED_SUITE_COUNT === '') {
      fail('P3B.3 EXECUTED_SUITE_COUNT missing');
    }
    if (!p3b3.TESTED_CODE_SHA) fail('P3B.3 TESTED_CODE_SHA missing');
    if (p3b3.TESTED_CODE_SHA !== requiredSha) fail('P3B.3 testedCodeSha mismatch');
    if (Number(p3b3.GATE_EXIT_CODE ?? 1) !== 0) fail('P3B.3 gate exit nonzero');
    if (p3b3.REQUIRED_SKIP_VETO !== 'PASS') fail('P3B.3 REQUIRED_SKIP_VETO');
    if (p3b3.MANIFEST_VERIFIED !== 'YES') fail('P3B.3 MANIFEST_VERIFIED must be YES');

    p3b3Executed = assertFiniteNonNegInt(p3b3.EXECUTED_SUITE_COUNT, 'P3B.3 EXECUTED_SUITE_COUNT');
    p3b3Passed = assertFiniteNonNegInt(p3b3.TOTAL_PASSED_TESTS, 'P3B.3 TOTAL_PASSED_TESTS');
    p3b3Skips = assertFiniteNonNegInt(
      p3b3.TOTAL_SKIPPED_REQUIRED_TESTS,
      'P3B.3 TOTAL_SKIPPED_REQUIRED_TESTS',
    );
    requireExecutedSuiteFields(p3b3, 'P3B.3', mandatoryFourSegmentCertification);
    if (p3b3Executed < 7 || p3b3Expected < 7) fail('P3B.3 suite count below baseline');
    if (p3b3Passed < 38) fail('P3B.3 passed tests below baseline');
    if (p3b3Skips !== 0) fail('P3B.3 required skip veto');
    p3b3ManifestVerifiedOut = p3b3ManifestVerified ?? 'YES';
  }

  const combinedPassed = p3aPassed + p3b1Passed + p3b2Passed + p3b3Passed;
  const combinedSkips = p3aSkips + p3b1Skips + p3b2Skips + p3b3Skips;
  const combinedSuites = p3aExecuted + p3b1Executed + p3b2Executed + p3b3Executed;
  const threeSegmentPassed = p3aPassed + p3b1Passed + p3b2Passed;
  const threeSegmentSuites = p3aExecuted + p3b1Executed + p3b2Executed;

  if (mandatoryFourSegmentCertification || (requireP3b2 && requireP3b3)) {
    if (threeSegmentPassed < 267) fail('three-segment passed tests below 267 baseline');
    if (combinedPassed < 305) fail('four-segment combined passed tests below 305 baseline');
    if (combinedSuites < 39) fail('four-segment combined suite count below 39 baseline');
  } else if (allowThreeSegmentHistoricalValidation && requireP3b2 && !requireP3b3) {
    if (threeSegmentPassed < 267) fail('three-segment passed tests below 267 baseline');
    if (threeSegmentSuites < 32) fail('three-segment suite count below 32 baseline');
  } else if (combinedPassed < 204) {
    fail('combined passed tests below 204 baseline');
  }

  const out = {
    P3A_EXPECTED_SUITE_COUNT: p3aExpected,
    P3A_EXECUTED_SUITE_COUNT: p3aExecuted,
    P3A_PASSED_SUITE_COUNT: mandatoryFourSegmentCertification
      ? assertFiniteNonNegInt(p3a.PASSED_SUITE_COUNT, 'P3A PASSED_SUITE_COUNT')
      : Number(p3a.PASSED_SUITE_COUNT ?? p3aExecuted),
    P3A_PASSED_TESTS: p3aPassed,
    P3A_REQUIRED_SKIPS: p3aSkips,
    P3B1_EXPECTED_SUITE_COUNT: p3b1Expected,
    P3B1_EXECUTED_SUITE_COUNT: p3b1Executed,
    P3B1_PASSED_SUITE_COUNT: mandatoryFourSegmentCertification
      ? assertFiniteNonNegInt(p3b1.PASSED_SUITE_COUNT, 'P3B.1 PASSED_SUITE_COUNT')
      : Number(p3b1.PASSED_SUITE_COUNT ?? p3b1Executed),
    P3B1_PASSED_TESTS: p3b1Passed,
    P3B1_REQUIRED_SKIPS: p3b1Skips,
    P3B1_MANIFEST_VERIFIED: p3b1ManifestVerified,
    P3B1_REQUIRED_SKIP_VETO: p3b1.REQUIRED_SKIP_VETO,
    P3B1_GATE_EXIT_CODE: 0,
    EXISTING_P3A_P3B1_PASSED_TESTS: p3aPassed + p3b1Passed,
    THREE_SEGMENT_PASSED_TESTS: threeSegmentPassed,
    THREE_SEGMENT_SUITE_COUNT: threeSegmentSuites,
    COMBINED_PASSED_SUITE_COUNT: combinedSuites,
    COMBINED_PASSED_TESTS: combinedPassed,
    COMBINED_REQUIRED_SKIPS: combinedSkips,
    COMBINED_GATE_EXIT_CODE: 0,
    TESTED_CODE_SHA: requiredSha,
  };

  if (requireP3b2) {
    const p3b2Kv = parseKvLines(p3b2EvidenceText);
    const p3b2PassedSuite = Number(p3b2Kv.PASSED_SUITE_COUNT ?? p3b2Executed);
    if (!Number.isFinite(p3b2PassedSuite) || p3b2PassedSuite < 0) {
      fail('P3B.2 PASSED_SUITE_COUNT invalid');
    }
    Object.assign(out, {
      P3B2_EXPECTED_SUITE_COUNT: p3b2Expected,
      P3B2_EXECUTED_SUITE_COUNT: p3b2Executed,
      P3B2_PASSED_SUITE_COUNT: p3b2PassedSuite,
      P3B2_PASSED_TESTS: p3b2Passed,
      P3B2_REQUIRED_SKIPS: p3b2Skips,
      P3B2_MANIFEST_VERIFIED: p3b2ManifestVerifiedOut,
      P3B2_REQUIRED_SKIP_VETO: 'PASS',
      P3B2_GATE_EXIT_CODE: 0,
    });
  }

  if (requireP3b3) {
    const p3b3Kv = parseKvLines(p3b3EvidenceText);
    const p3b3PassedSuite = Number(p3b3Kv.PASSED_SUITE_COUNT ?? p3b3Executed);
    if (!Number.isFinite(p3b3PassedSuite) || p3b3PassedSuite < 0) {
      fail('P3B.3 PASSED_SUITE_COUNT invalid');
    }
    Object.assign(out, {
      P3B3_EXPECTED_SUITE_COUNT: p3b3Expected,
      P3B3_EXECUTED_SUITE_COUNT: p3b3Executed,
      P3B3_PASSED_SUITE_COUNT: p3b3PassedSuite,
      P3B3_PASSED_TESTS: p3b3Passed,
      P3B3_REQUIRED_SKIPS: p3b3Skips,
      P3B3_MANIFEST_VERIFIED: p3b3ManifestVerifiedOut,
      P3B3_REQUIRED_SKIP_VETO: 'PASS',
      P3B3_GATE_EXIT_CODE: 0,
    });
  }

  return out;
}

if (process.argv[1]?.endsWith('usr-p3a3-p3b1-combined-gate-evidence.mjs')) {
  const args = process.argv.slice(2);
  const getArg = (name) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : undefined;
  };
  try {
    const summary = validateCombinedGateEvidence({
      testedCodeSha: getArg('--tested-sha'),
      p3aEvidenceText: getArg('--p3a-evidence') ?? '',
      p3b1EvidenceText: getArg('--p3b1-evidence') ?? '',
      p3b1ChildMarkerPresent: getArg('--p3b1-marker') === '1',
      p3b1ManifestVerified: getArg('--p3b1-manifest') ?? 'NO',
      p3b2EvidenceText: getArg('--p3b2-evidence'),
      p3b2ChildMarkerPresent: getArg('--p3b2-marker') === '1',
      p3b2ManifestVerified: getArg('--p3b2-manifest') ?? 'NO',
      p3b3EvidenceText: getArg('--p3b3-evidence'),
      p3b3ChildMarkerPresent: getArg('--p3b3-marker') === '1',
      p3b3ManifestVerified: getArg('--p3b3-manifest') ?? 'NO',
      mandatoryFourSegmentCertification: getArg('--mandatory-four-segment') === '1',
      allowThreeSegmentHistoricalValidation: getArg('--allow-three-segment-historical') === '1',
    });
    for (const [k, v] of Object.entries(summary)) {
      console.log(`${k}=${v}`);
    }
    process.exit(0);
  } catch (e) {
    console.error(String(e.message ?? e));
    console.log('COMBINED_GATE_EXIT_CODE=1');
    process.exit(1);
  }
}