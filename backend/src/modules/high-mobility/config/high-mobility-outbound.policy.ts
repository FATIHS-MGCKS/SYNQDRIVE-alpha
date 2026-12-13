import type { HmAppConfig } from '@config/high-mobility.config';
import {
  expectedHmApiHost,
  normalizeHmEnv,
  type HmSingleAppFeasibility,
} from './high-mobility-config.contract';

export type HmProviderRestKind = 'READ' | 'MUTATION';

export type HmOutboundBlockCode =
  | 'NO_OUTBOUND_LIVE_ENFORCED'
  | 'FEASIBILITY_FAIL'
  | 'LIVE_MUTATION_NON_PRODUCTION'
  | 'SANDBOX_HOST_MISMATCH'
  | 'LIVE_PROVIDER_HOST_BLOCKED';

export type HmOutboundDecision =
  | { allowed: true }
  | { allowed: false; code: HmOutboundBlockCode; message: string };

function apiHostname(app: HmAppConfig): string {
  return app.apiBaseUrl.replace(/^https?:\/\//, '').split('/')[0]?.toLowerCase() ?? '';
}

function hostMatchesEnv(app: HmAppConfig, env: 'live' | 'sandbox'): boolean {
  return apiHostname(app).includes(expectedHmApiHost(env));
}

/**
 * P2-C no-outbound-live / simulator safety for HM REST (pure, no I/O).
 */
export function evaluateHmProviderRestOutbound(
  app: HmAppConfig,
  kind: HmProviderRestKind,
  ctx: {
    feasibility: HmSingleAppFeasibility;
    nodeEnv?: string;
    noOutboundLive?: boolean;
    allowLiveOutboundNonProd?: boolean;
  },
): HmOutboundDecision {
  const noOutboundLive =
    ctx.noOutboundLive ?? process.env.HM_NO_OUTBOUND_LIVE === 'true';
  const allowLiveNonProd =
    ctx.allowLiveOutboundNonProd ??
    process.env.HM_ALLOW_LIVE_OUTBOUND_NON_PROD === 'true';

  if (noOutboundLive) {
    return {
      allowed: false,
      code: 'NO_OUTBOUND_LIVE_ENFORCED',
      message:
        'HM provider REST outbound disabled (HM_NO_OUTBOUND_LIVE=true) — simulator / fail-closed mode.',
    };
  }

  if (ctx.feasibility.verdict === 'FAIL') {
    return {
      allowed: false,
      code: 'FEASIBILITY_FAIL',
      message: ctx.feasibility.rationale,
    };
  }

  const env = normalizeHmEnv(app.env);

  if (env === 'sandbox') {
    if (!hostMatchesEnv(app, 'sandbox')) {
      return {
        allowed: false,
        code: 'SANDBOX_HOST_MISMATCH',
        message:
          'HM sandbox ENV configured but API base URL is not the sandbox host — blocking provider REST.',
      };
    }
    return { allowed: true };
  }

  if (env === 'live' || env === 'unset') {
    const liveCapable = hostMatchesEnv(app, 'live') || env === 'unset';
    if (kind === 'MUTATION' && liveCapable) {
      if (ctx.nodeEnv !== 'production' && !allowLiveNonProd) {
        return {
          allowed: false,
          code: 'LIVE_MUTATION_NON_PRODUCTION',
          message:
            'HM live provider mutations blocked outside production (set HM_ALLOW_LIVE_OUTBOUND_NON_PROD=true to override).',
        };
      }
      if (env === 'unset' && !hostMatchesEnv(app, 'live')) {
        return {
          allowed: false,
          code: 'LIVE_PROVIDER_HOST_BLOCKED',
          message: 'HM ENV unset with non-live API host — blocking live-leaning mutations.',
        };
      }
    }
  }

  return { allowed: true };
}