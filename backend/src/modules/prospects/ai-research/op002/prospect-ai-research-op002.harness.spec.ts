import {
  isPrsOp002RuntimeVerifyEnabled,
  runOp002OfflineVerification,
  PRS_OP002_RUNTIME_VERIFY_ENV,
} from './prospect-ai-research-op002.harness';

const PRS_GATE_ENV_KEYS = [
  'PRS_AI_RESEARCH_WORKER_ENABLED',
  'PRS_AI_RESEARCH_EXECUTION_ENABLED',
  'PRS_AI_RESEARCH_APPLY_ENABLED',
] as const;

describe('prospect-ai-research-op002.harness (always on)', () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of PRS_GATE_ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of PRS_GATE_ENV_KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it('runOp002OfflineVerification passes default-off gates + URL matrix', () => {
    const result = runOp002OfflineVerification();
    expect(result.pass).toBe(true);
    expect(result.gateSnapshot.allDefaultOff).toBe(true);
  });
});

const describeRuntimeHarness = isPrsOp002RuntimeVerifyEnabled()
  ? describe
  : describe.skip;

describeRuntimeHarness('prospect-ai-research-op002.harness (PRS_OP002_RUNTIME_VERIFY=1)', () => {
  it('is enabled only via explicit env opt-in', () => {
    expect(process.env[PRS_OP002_RUNTIME_VERIFY_ENV]).toBe('1');
  });

  it('re-runs offline verification (manual DV entry — no live Mistral / no outbound fetch)', () => {
    const result = runOp002OfflineVerification();
    expect(result.pass).toBe(true);
  });
});