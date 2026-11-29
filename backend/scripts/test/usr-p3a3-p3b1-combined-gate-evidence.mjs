#!/usr/bin/env node
/**
 * Fail-closed validator for combined USR-P3A.3 + USR-P3B.1 product gate attestation.
 */
import { loadSuiteManifest as loadP3aManifest } from './usr-p3a3-postgres-gate-evidence.mjs';
import { loadSuiteManifest as loadP3b1Manifest } from './usr-p3b1-postgres-gate-evidence.mjs';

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

export function validateCombinedGateEvidence(input) {
  const {
    testedCodeSha,
    p3aEvidenceText,
    p3b1EvidenceText,
    p3b1ChildMarkerPresent,
    p3b1ManifestVerified,
  } = input;

  if (!p3b1ChildMarkerPresent) fail('USR_P3B1_PG_EXECUTED marker missing from child gate');
  if (p3b1ManifestVerified !== 'YES') fail('P3B1_MANIFEST_VERIFIED must be YES');

  const p3a = parseKvLines(p3aEvidenceText);
  const p3b1 = parseKvLines(p3b1EvidenceText);

  const p3aManifest = loadP3aManifest();
  const p3b1Manifest = loadP3b1Manifest();

  const p3aExpected = p3aManifest.suites.length;
  const p3b1Expected = p3b1Manifest.suites.length;

  if (p3a.EXECUTED_SUITE_COUNT == null || p3a.EXECUTED_SUITE_COUNT === '') {
    fail('P3A EXECUTED_SUITE_COUNT missing');
  }
  if (p3b1.EXECUTED_SUITE_COUNT == null || p3b1.EXECUTED_SUITE_COUNT === '') {
    fail('P3B.1 EXECUTED_SUITE_COUNT missing');
  }
  if (!p3a.TESTED_CODE_SHA) fail('P3A TESTED_CODE_SHA missing');
  if (!p3b1.TESTED_CODE_SHA) fail('P3B.1 TESTED_CODE_SHA missing');
  if (p3a.TOTAL_PASSED_TESTS == null || p3a.TOTAL_PASSED_TESTS === '') fail('P3A TOTAL_PASSED_TESTS missing');
  if (p3b1.TOTAL_PASSED_TESTS == null || p3b1.TOTAL_PASSED_TESTS === '') {
    fail('P3B.1 TOTAL_PASSED_TESTS missing');
  }
  if (p3a.TOTAL_SKIPPED_REQUIRED_TESTS == null || p3a.TOTAL_SKIPPED_REQUIRED_TESTS === '') {
    fail('P3A TOTAL_SKIPPED_REQUIRED_TESTS missing');
  }
  if (p3b1.TOTAL_SKIPPED_REQUIRED_TESTS == null || p3b1.TOTAL_SKIPPED_REQUIRED_TESTS === '') {
    fail('P3B.1 TOTAL_SKIPPED_REQUIRED_TESTS missing');
  }

  const p3aExecuted = Number(p3a.EXECUTED_SUITE_COUNT);
  const p3b1Executed = Number(p3b1.EXECUTED_SUITE_COUNT);
  const p3aPassed = Number(p3a.TOTAL_PASSED_TESTS);
  const p3b1Passed = Number(p3b1.TOTAL_PASSED_TESTS);
  const p3aSkips = Number(p3a.TOTAL_SKIPPED_REQUIRED_TESTS);
  const p3b1Skips = Number(p3b1.TOTAL_SKIPPED_REQUIRED_TESTS);

  if (p3aExecuted < 11 || p3aExpected < 11) fail('P3A suite count below baseline');
  if (p3b1Executed < 9 || p3b1Expected < 9) fail('P3B.1 suite count below baseline');
  if (p3aPassed < 119) fail('P3A passed tests below baseline');
  if (p3b1Passed < 81) fail('P3B.1 passed tests below baseline');
  if (p3aSkips !== 0 || p3b1Skips !== 0) fail('required skip veto');

  const p3aSha = p3a.TESTED_CODE_SHA ?? '';
  const p3b1Sha = p3b1.TESTED_CODE_SHA ?? '';
  if (testedCodeSha && p3aSha && p3aSha !== testedCodeSha) fail('P3A testedCodeSha mismatch');
  if (testedCodeSha && p3b1Sha && p3b1Sha !== testedCodeSha) fail('P3B.1 testedCodeSha mismatch');

  if (Number(p3a.GATE_EXIT_CODE ?? 1) !== 0) fail('P3A gate exit nonzero');
  if (Number(p3b1.GATE_EXIT_CODE ?? 1) !== 0) fail('P3B.1 gate exit nonzero');
  if (p3a.REQUIRED_SKIP_VETO !== 'PASS') fail('P3A REQUIRED_SKIP_VETO');
  if (p3b1.REQUIRED_SKIP_VETO !== 'PASS') fail('P3B.1 REQUIRED_SKIP_VETO');

  const combinedPassed = p3aPassed + p3b1Passed;
  const combinedSkips = p3aSkips + p3b1Skips;

  if (combinedPassed < 200) fail('combined passed tests below baseline');

  return {
    P3A_EXPECTED_SUITE_COUNT: p3aExpected,
    P3A_EXECUTED_SUITE_COUNT: p3aExecuted,
    P3A_PASSED_SUITE_COUNT: Number(p3a.PASSED_SUITE_COUNT ?? p3aExecuted),
    P3A_PASSED_TESTS: p3aPassed,
    P3A_REQUIRED_SKIPS: p3aSkips,
    P3B1_EXPECTED_SUITE_COUNT: p3b1Expected,
    P3B1_EXECUTED_SUITE_COUNT: p3b1Executed,
    P3B1_PASSED_SUITE_COUNT: Number(p3b1.PASSED_SUITE_COUNT ?? p3b1Executed),
    P3B1_PASSED_TESTS: p3b1Passed,
    P3B1_REQUIRED_SKIPS: p3b1Skips,
    P3B1_MANIFEST_VERIFIED: p3b1ManifestVerified,
    P3B1_REQUIRED_SKIP_VETO: p3b1.REQUIRED_SKIP_VETO,
    P3B1_GATE_EXIT_CODE: 0,
    COMBINED_PASSED_TESTS: combinedPassed,
    COMBINED_REQUIRED_SKIPS: combinedSkips,
    COMBINED_GATE_EXIT_CODE: 0,
    TESTED_CODE_SHA: testedCodeSha ?? p3aSha,
  };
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