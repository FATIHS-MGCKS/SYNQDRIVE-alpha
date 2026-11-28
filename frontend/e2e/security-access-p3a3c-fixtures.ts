import type { Page } from '@playwright/test';
import { installSecurityAccessMocks } from './security-access-fixtures';
import { buildSyntheticAccessJwt } from '../src/lib/access-jwt-claims';
import { mockMasterSidebarAdmin } from './master-sidebar-v1-fixtures';

type CreateAttempt = { headers: Record<string, string>; body: Record<string, unknown> };
type PatchAttempt = { headers: Record<string, string>; body: Record<string, unknown> };

import { SA_FIXTURE_USER_A } from './security-access-fixtures';

const PROFILE_USER_ID = SA_FIXTURE_USER_A.id;
export const FIXTURE_STEP_UP_GRANT = 'fixture-step-up-grant';

const createAttempts: CreateAttempt[] = [];
const patchAttempts: PatchAttempt[] = [];
let requireStepUpUntilChallenge = false;
let requireProfileStepUpUntilChallenge = false;
let failNextCreateOnce = false;
let delayMfaChallengeMs = 0;
let authoritativeProfile: Record<string, unknown> = {
  firstName: 'Fixture',
  lastName: 'User',
  name: 'Fixture User A',
  phone: null,
  mobile: null,
  address: null,
  language: 'en',
  timezone: 'Europe/Berlin',
  dateFormat: 'DD.MM.YYYY',
};

export function resetP3a3cFixtureState() {
  createAttempts.length = 0;
  patchAttempts.length = 0;
  requireStepUpUntilChallenge = false;
  requireProfileStepUpUntilChallenge = false;
  failNextCreateOnce = false;
  delayMfaChallengeMs = 0;
  authoritativeProfile = {
    firstName: 'Fixture',
    lastName: 'User',
    name: 'Fixture User A',
    phone: null,
    mobile: null,
    address: null,
    language: 'en',
    timezone: 'Europe/Berlin',
    dateFormat: 'DD.MM.YYYY',
  };
}

export function getRecordedCreateAttempts() {
  return [...createAttempts];
}

export function getRecordedPatchAttempts() {
  return [...patchAttempts];
}

function fulfillCreate(route: import('@playwright/test').Route, body: Record<string, unknown>) {
  const invite = Boolean(
    (body.initialMembership as { inviteByEmail?: boolean } | undefined)?.inviteByEmail,
  );
  const credential = Boolean(body.sendCredentialSetup);
  return route.fulfill({
    status: 201,
    contentType: 'application/json',
    body: JSON.stringify({
      user: {
        id: '00000000-0000-4000-8000-0000000000c3',
        email: body.email ?? 'new@fixture.test',
        name: [body.firstName, body.lastName].filter(Boolean).join(' ') || null,
        firstName: body.firstName ?? null,
        lastName: body.lastName ?? null,
        status: 'ACTIVE',
        platformRole: 'USER',
      },
      onboarding: {
        identityCreated: true,
        invitationPersisted: invite,
        deliveryRequested: invite || credential,
        deliveryConfirmed: false,
        accountReadyForAuthentication: credential,
      },
      membership: body.initialMembership
        ? { status: credential ? 'ACTIVE' : 'INVITED' }
        : null,
    }),
  });
}

export async function installSecurityAccessP3a3cMocks(page: Page) {
  resetP3a3cFixtureState();
  await installSecurityAccessMocks(page);

  await page.route('**/api/v1/account/mfa/challenge', async (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    const respond = () =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          stepUpToken: FIXTURE_STEP_UP_GRANT,
          accessToken: buildSyntheticAccessJwt(mockMasterSidebarAdmin.id, 'fam-e2e-master', 'stepup'),
          stepUpExpiresAt: new Date(Date.now() + 60_000).toISOString(),
        }),
      });
    if (delayMfaChallengeMs > 0) {
      await new Promise((r) => setTimeout(r, delayMfaChallengeMs));
    }
    return respond();
  });

  await page.route('**/api/v1/admin/security/users/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();
    if (url.includes(`/admin/security/users/${PROFILE_USER_ID}`) && method === 'GET' && !url.includes('/sessions')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: PROFILE_USER_ID,
          name: SA_FIXTURE_USER_A.name,
          email: SA_FIXTURE_USER_A.email,
          role: 'Member',
          platformRole: null,
          accountState: 'ACTIVE',
          mfaState: 'ENABLED',
          attentionCodes: [],
          lastActive: '2024-06-01T00:00:00Z',
          createdAt: '2024-01-01T00:00:00Z',
          globalProfile: { ...authoritativeProfile },
          memberships: [],
          mfa: {
            enrolled: true,
            factorTypes: ['totp'],
            recoveryCodesRemaining: 2,
            enrollmentRequired: false,
            stepUpEnforced: true,
          },
          recentPrivilegedActivity: [],
        }),
      });
    }
    if (url.includes(`/admin/security/users/${PROFILE_USER_ID}`) && method === 'PATCH') {
      const body = route.request().postDataJSON() as Record<string, unknown>;
      const headers = route.request().headers();
      patchAttempts.push({ headers, body });
      const grant = headers['x-step-up-token'];
      if (requireProfileStepUpUntilChallenge) {
        if (!grant) {
          return route.fulfill({
            status: 403,
            contentType: 'application/json',
            body: JSON.stringify({
              code: 'STEP_UP_REQUIRED',
              message: '[STEP_UP_REQUIRED] MFA confirmation required',
              action: 'MASTER_USER_MANAGEMENT',
            }),
          });
        }
        if (grant !== FIXTURE_STEP_UP_GRANT) {
          return route.fulfill({
            status: 403,
            contentType: 'application/json',
            body: JSON.stringify({
              code: 'STEP_UP_EXPIRED',
              message: '[STEP_UP_EXPIRED] Invalid step-up grant',
            }),
          });
        }
      }
      authoritativeProfile = { ...authoritativeProfile, ...body };
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: PROFILE_USER_ID,
            email: SA_FIXTURE_USER_A.email,
            name: (authoritativeProfile.name as string) ?? 'Fixture User A',
          },
          globalProfile: { ...authoritativeProfile },
        }),
      });
    }
    return route.fallback();
  });

  await page.route('**/api/v1/admin/security/users', async (route) => {
    const url = route.request().url();
    if (!url.match(/\/admin\/security\/users\/?(\?.*)?$/) || route.request().method() !== 'POST') {
      return route.fallback();
    }
    const body = route.request().postDataJSON() as Record<string, unknown>;
    const headers = route.request().headers();
    createAttempts.push({ headers, body });
    if (failNextCreateOnce) {
      failNextCreateOnce = false;
      return route.fulfill({ status: 503, body: 'transient' });
    }
    if (requireStepUpUntilChallenge) {
      const grant = headers['x-step-up-token'];
      if (!grant) {
        return route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'STEP_UP_REQUIRED',
            message: '[STEP_UP_REQUIRED] MFA confirmation required',
            action: 'MASTER_USER_MANAGEMENT',
          }),
        });
      }
      if (grant !== FIXTURE_STEP_UP_GRANT) {
        return route.fulfill({
          status: 403,
          contentType: 'application/json',
          body: JSON.stringify({
            code: 'STEP_UP_EXPIRED',
            message: '[STEP_UP_EXPIRED] Invalid step-up grant',
          }),
        });
      }
    }
    return fulfillCreate(route, body);
  });
}

export function armCreateStepUpChallenge() {
  requireStepUpUntilChallenge = true;
  requireProfileStepUpUntilChallenge = false;
}

export function armProfileStepUpChallenge() {
  requireProfileStepUpUntilChallenge = true;
  requireStepUpUntilChallenge = false;
}

export function disarmProfileStepUpChallenge() {
  requireProfileStepUpUntilChallenge = false;
}

export function armTransientCreateFailure() {
  failNextCreateOnce = true;
}

export function armDelayedMfaChallenge(ms: number) {
  delayMfaChallengeMs = ms;
}

export function getAuthoritativeProfile() {
  return { ...authoritativeProfile };
}

export { PROFILE_USER_ID };