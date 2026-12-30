import prsAiResearchConfig from '@config/prs-ai-research.config';
import {
  assessProspectResearchRedirectChain,
  assessProspectResearchUrl,
  type ProspectResearchUrlDenyCode,
} from '../url-policy/prospect-ai-research-url-policy';

export const PRS_OP002_RUNTIME_VERIFY_ENV = 'PRS_OP002_RUNTIME_VERIFY';

export function isPrsOp002RuntimeVerifyEnabled(): boolean {
  return (process.env[PRS_OP002_RUNTIME_VERIFY_ENV] ?? '').trim() === '1';
}

export type Op002AdmissionGateSnapshot = {
  workerEnabled: boolean;
  executionEnabled: boolean;
  applyEnabled: boolean;
  /** All runtime gates must stay false in CI/default verification. */
  allDefaultOff: boolean;
};

export function buildOp002AdmissionGateSnapshot(
  env: NodeJS.ProcessEnv = process.env,
): Op002AdmissionGateSnapshot {
  const config = prsAiResearchConfig();
  void env;
  const snapshot = {
    workerEnabled: config.workerEnabled,
    executionEnabled: config.executionEnabled,
    applyEnabled: config.applyEnabled,
    allDefaultOff: false,
  };
  snapshot.allDefaultOff =
    !snapshot.workerEnabled && !snapshot.executionEnabled && !snapshot.applyEnabled;
  return snapshot;
}

export type Op002UrlPolicyCase = {
  id: string;
  url: string;
  expectAllowed: boolean;
  expectCode?: ProspectResearchUrlDenyCode;
};

/** Offline matrix — no DNS, no HTTP (OP-002 sub-gate). */
export const OP002_URL_POLICY_OFFLINE_CASES: readonly Op002UrlPolicyCase[] = [
  { id: 'public-https', url: 'https://www.example.com/', expectAllowed: true },
  { id: 'loopback', url: 'http://127.0.0.1/', expectAllowed: false, expectCode: 'IP_BLOCKED' },
  {
    id: 'metadata-ipv4',
    url: 'http://169.254.169.254/',
    expectAllowed: false,
    expectCode: 'HOST_BLOCKED',
  },
  {
    id: 'metadata-host',
    url: 'http://metadata.google.internal/',
    expectAllowed: false,
    expectCode: 'HOST_BLOCKED',
  },
  {
    id: 'userinfo-bypass',
    url: 'http://secret@10.0.0.1/',
    expectAllowed: false,
    expectCode: 'CREDENTIALS_IN_URL',
  },
  {
    id: 'ipv6-loopback-brackets',
    url: 'http://[::1]/',
    expectAllowed: false,
    expectCode: 'IP_BLOCKED',
  },
  {
    id: 'ipv6-mapped-loopback-brackets',
    url: 'http://[::ffff:127.0.0.1]/',
    expectAllowed: false,
    expectCode: 'IP_BLOCKED',
  },
  {
    id: 'ipv6-mapped-metadata-brackets',
    url: 'http://[::ffff:169.254.169.254]/',
    expectAllowed: false,
    expectCode: 'IP_BLOCKED',
  },
  {
    id: 'ipv6-link-local-brackets',
    url: 'http://[fe80::1]/',
    expectAllowed: false,
    expectCode: 'IP_BLOCKED',
  },
  {
    id: 'ipv6-ula-brackets',
    url: 'http://[fc00::1]/',
    expectAllowed: false,
    expectCode: 'IP_BLOCKED',
  },
] as const;

export type Op002OfflineVerificationResult = {
  pass: boolean;
  gateSnapshot: Op002AdmissionGateSnapshot;
  urlCases: Array<{
    id: string;
    pass: boolean;
    decision: ReturnType<typeof assessProspectResearchUrl>;
  }>;
  redirectChainPass: boolean;
};

export function runOp002OfflineVerification(): Op002OfflineVerificationResult {
  const gateSnapshot = buildOp002AdmissionGateSnapshot();
  const urlCases = OP002_URL_POLICY_OFFLINE_CASES.map((c) => {
    const decision = assessProspectResearchUrl(c.url);
    const pass =
      decision.allowed === c.expectAllowed &&
      (!c.expectCode || (!decision.allowed && decision.code === c.expectCode));
    return { id: c.id, pass, decision };
  });

  const redirectChainPass = assessProspectResearchRedirectChain([
    'https://redirect.example/',
    'https://landing.example/page',
  ]).allowed;

  const pass =
    gateSnapshot.allDefaultOff &&
    urlCases.every((c) => c.pass) &&
    redirectChainPass;

  return {
    pass,
    gateSnapshot,
    urlCases,
    redirectChainPass,
  };
}