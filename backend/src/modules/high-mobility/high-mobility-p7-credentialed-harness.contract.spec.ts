/**
 * HM-P7 / HM-F-013 — credentialed harness must be opt-in; routine CI stays fixture-only.
 */
import { HM_P7_CREDENTIALED_E2E_ENV } from './hm-p7-commercial.manifest';

describe('HM-P7 credentialed harness gate (contract)', () => {
  it('P7-CRED-01 routine CI does not arm credentialed HM E2E', () => {
    const armed = process.env[HM_P7_CREDENTIALED_E2E_ENV];
    expect(armed).not.toBe('1');
    expect(armed).not.toBe('true');
  });

  it('P7-CRED-02 HM_NO_OUTBOUND_LIVE default posture is not disabled in CI scripts', () => {
    expect(process.env.HM_ALLOW_LIVE_OUTBOUND_NON_PROD).not.toBe('true');
  });
});