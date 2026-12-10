import type { HmAppConfig, HmDualAppConfig } from '@config/high-mobility.config';

export type HmConfigIssueSeverity = 'critical' | 'warning' | 'info';

export type HmConfigIssueCode =
  | 'ENV_IMPLICIT_LIVE_DEFAULT'
  | 'ENV_API_BASE_MISMATCH'
  | 'DUAL_APP_ENV_CONFLICT'
  | 'DUAL_APP_BOTH_OAUTH_ACTIVE'
  | 'SANDBOX_CREDENTIALS_ON_PRODUCTION_NODE'
  | 'LIVE_OUTBOUND_UNGUARDED_IN_NON_PRODUCTION'
  | 'UNIFIED_APP_FEASIBILITY_FAIL'
  | 'UNIFIED_APP_FEASIBILITY_PASS';

export type HmConfigIssue = {
  code: HmConfigIssueCode;
  severity: HmConfigIssueSeverity;
  message: string;
  appContainer?: 'healthApp' | 'telemetryApp' | 'unifiedApp';
};

export type HmSingleAppFeasibilityVerdict = 'PASS' | 'CONDITIONAL' | 'FAIL';

export type HmSingleAppFeasibility = {
  verdict: HmSingleAppFeasibilityVerdict;
  unifiedAppConfigured: boolean;
  activeOAuthContainers: Array<'healthApp' | 'telemetryApp'>;
  rationale: string;
};

const LIVE_API_HOST = 'api.high-mobility.com';
const SANDBOX_API_HOST = 'sandbox.api.high-mobility.com';

export function normalizeHmEnv(raw: string | undefined): 'live' | 'sandbox' | 'unset' {
  const trimmed = raw?.trim().toLowerCase();
  if (!trimmed) return 'unset';
  if (trimmed === 'sandbox') return 'sandbox';
  return 'live';
}

export function expectedHmApiHost(env: 'live' | 'sandbox'): string {
  return env === 'sandbox' ? SANDBOX_API_HOST : LIVE_API_HOST;
}

export function appHasOutboundCapability(app: HmAppConfig): boolean {
  return app.oauthReady || app.mqttReady;
}

function apiBaseMatchesEnv(app: HmAppConfig): boolean {
  const env = normalizeHmEnv(app.env);
  if (env === 'unset') return true;
  const host = app.apiBaseUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
  return host.includes(expectedHmApiHost(env));
}

/**
 * NC-01 / HM-F-009 — prove whether target single-app operation is feasible for this deployment.
 */
export function assessSingleAppFeasibility(config: HmDualAppConfig): HmSingleAppFeasibility {
  if (config.unifiedApp?.oauthReady) {
    return {
      verdict: 'PASS',
      unifiedAppConfigured: true,
      activeOAuthContainers: [],
      rationale: 'HM_APP unified credentials configured (NC-01 target path).',
    };
  }

  const active: Array<'healthApp' | 'telemetryApp'> = [];
  if (config.healthApp.oauthReady) active.push('healthApp');
  if (config.telemetryApp.oauthReady) active.push('telemetryApp');

  if (active.length === 0) {
    return {
      verdict: 'PASS',
      unifiedAppConfigured: false,
      activeOAuthContainers: [],
      rationale: 'No HM OAuth credentials configured — degraded/off mode is safe.',
    };
  }

  if (active.length === 1) {
    return {
      verdict: 'PASS',
      unifiedAppConfigured: false,
      activeOAuthContainers: active,
      rationale: `Single dual-container OAuth active (${active[0]}) — consolidation feasible.`,
    };
  }

  const healthEnv = normalizeHmEnv(config.healthApp.env);
  const telemetryEnv = normalizeHmEnv(config.telemetryApp.env);
  const sameClient =
    config.healthApp.clientId &&
    config.healthApp.clientId === config.telemetryApp.clientId;

  if (healthEnv !== 'unset' && healthEnv === telemetryEnv && sameClient) {
    return {
      verdict: 'CONDITIONAL',
      unifiedAppConfigured: false,
      activeOAuthContainers: active,
      rationale:
        'Both containers share client id and ENV — migrate to HM_APP_* without dual outbound transports.',
    };
  }

  if (healthEnv !== 'unset' && telemetryEnv !== 'unset' && healthEnv !== telemetryEnv) {
    return {
      verdict: 'FAIL',
      unifiedAppConfigured: false,
      activeOAuthContainers: active,
      rationale: 'Conflicting live vs sandbox ENV across active HM containers (NC-01.1).',
    };
  }

  return {
    verdict: 'CONDITIONAL',
    unifiedAppConfigured: false,
    activeOAuthContainers: active,
    rationale: 'Dual OAuth without unified HM_APP — requires P2 consolidation before live outbound.',
  };
}

/**
 * P2-A contract validation for HM config (pure — no I/O).
 */
export function validateHmDualAppConfig(
  config: HmDualAppConfig,
  opts: { nodeEnv: string | undefined },
): HmConfigIssue[] {
  const issues: HmConfigIssue[] = [];
  const nodeEnv = opts.nodeEnv ?? 'development';
  const isProductionNode = nodeEnv === 'production';

  const containers: Array<{ key: 'healthApp' | 'telemetryApp'; app: HmAppConfig }> = [
    { key: 'healthApp', app: config.healthApp },
    { key: 'telemetryApp', app: config.telemetryApp },
  ];

  for (const { key, app } of containers) {
    const envState = normalizeHmEnv(app.env);
    if (!app.envExplicit && appHasOutboundCapability(app)) {
      issues.push({
        code: 'ENV_IMPLICIT_LIVE_DEFAULT',
        severity: 'critical',
        appContainer: key,
        message:
          `${key}: HM ENV unset defaults to live (HM-F-001). Set ${key === 'healthApp' ? 'HM_HEALTH_APP' : 'HM_TELEMETRY_APP'}_ENV explicitly.`,
      });
    }
    if (!apiBaseMatchesEnv(app)) {
      issues.push({
        code: 'ENV_API_BASE_MISMATCH',
        severity: 'critical',
        appContainer: key,
        message: `${key}: API base URL does not match HM ENV (NC-02.1).`,
      });
    }
    if (envState === 'sandbox' && isProductionNode && app.oauthReady) {
      issues.push({
        code: 'SANDBOX_CREDENTIALS_ON_PRODUCTION_NODE',
        severity: 'critical',
        appContainer: key,
        message: `${key}: sandbox HM credentials on NODE_ENV=production (HM-F-002).`,
      });
    }
    if (envState === 'live' && !isProductionNode && app.oauthReady) {
      issues.push({
        code: 'LIVE_OUTBOUND_UNGUARDED_IN_NON_PRODUCTION',
        severity: 'warning',
        appContainer: key,
        message: `${key}: live HM outbound capable while NODE_ENV is not production — operator risk.`,
      });
    }
  }

  if (config.healthApp.oauthReady && config.telemetryApp.oauthReady) {
    issues.push({
      code: 'DUAL_APP_BOTH_OAUTH_ACTIVE',
      severity: 'warning',
      message: 'Both HM Health and Telemetry OAuth credentials are set — target is single HM app (NC-01).',
    });
    const hEnv = normalizeHmEnv(config.healthApp.env);
    const tEnv = normalizeHmEnv(config.telemetryApp.env);
    if (hEnv !== 'unset' && tEnv !== 'unset' && hEnv !== tEnv) {
      issues.push({
        code: 'DUAL_APP_ENV_CONFLICT',
        severity: 'critical',
        message: 'HM Health and Telemetry ENV disagree (live vs sandbox).',
      });
    }
  }

  const feasibility = assessSingleAppFeasibility(config);
  issues.push({
    code:
      feasibility.verdict === 'FAIL'
        ? 'UNIFIED_APP_FEASIBILITY_FAIL'
        : 'UNIFIED_APP_FEASIBILITY_PASS',
    severity: feasibility.verdict === 'FAIL' ? 'critical' : 'info',
    message: feasibility.rationale,
  });

  return issues;
}