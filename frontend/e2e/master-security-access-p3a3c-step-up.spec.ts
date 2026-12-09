import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { installSecurityAccessMocks } from './security-access-fixtures';
import { mockMasterSidebarAdmin, seedMasterSidebarAuth } from './master-sidebar-v1-fixtures';
import { buildSyntheticAccessJwt } from '../src/lib/access-jwt-claims';
import { SA_FIXTURE_USER_B } from './security-access-fixtures';
import {
  armCreateStepUpChallenge,
  armDelayedMfaChallenge,
  armProfileStepUpChallenge,
  disarmProfileStepUpChallenge,
  getAuthoritativeProfile,
  getRecordedCreateAttempts,
  getRecordedPatchAttempts,
  installSecurityAccessP3a3cMocks,
  PROFILE_USER_ID,
  resetP3a3cFixtureState,
} from './security-access-p3a3c-fixtures';

import { ensureSealCEvidenceDir, sealCEvidencePath } from './seal-c-evidence';

async function seedStepUpAuth(page: Page, locale: 'de' | 'en' = 'en') {
  const token = buildSyntheticAccessJwt(mockMasterSidebarAdmin.id, 'fam-e2e-master');
  await seedMasterSidebarAuth(page, locale);
  await page.addInitScript((accessToken) => {
    localStorage.setItem('synqdrive_token', accessToken);
  }, token);
}

const viewports = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 375, height: 812 },
] as const;

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  await ensureSealCEvidenceDir();
});

async function openCreateForm(page: Page) {
  await page.getByTestId('security-access-tab-users').click();
  await page.getByTestId('security-users-create').click();
  await expect(page.getByTestId('create-global-user-dialog')).toBeVisible();
}

async function completeMfaTotp(page: Page, digits = '123456') {
  const dialog = page.getByTestId('mfa-step-up-dialog');
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  const challenge = page.waitForResponse(
    (res) => res.url().includes('/account/mfa/challenge') && res.request().method() === 'POST' && res.ok(),
  );
  const otp = dialog.getByTestId('mfa-step-up-otp');
  await otp.click();
  await otp.pressSequentially(digits, { delay: 40 });
  await dialog.getByTestId('mfa-step-up-confirm').click();
  await challenge;
}

async function completeMfaRecovery(page: Page) {
  const dialog = page.getByTestId('mfa-step-up-dialog');
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  const challenge = page.waitForResponse(
    (res) => res.url().includes('/account/mfa/challenge') && res.request().method() === 'POST' && res.ok(),
  );
  await dialog.getByRole('button', { name: /Wiederherstellungscode verwenden/i }).click();
  await dialog.getByPlaceholder('XXXX-XXXX').fill('E2E-RCVR-CODE');
  await dialog.getByTestId('mfa-step-up-confirm').click();
  await challenge;
}

async function openProfileDrawer(page: Page) {
  await page.getByTestId('security-access-tab-users').click();
  const userDetail = page.waitForResponse(
    (res) => res.url().includes(PROFILE_USER_ID) && res.request().method() === 'GET' && res.ok(),
    { timeout: 30_000 },
  );
  const userRow = page
    .getByRole('button', { name: /Fixture User A/i })
    .or(page.getByRole('table').getByText('Fixture User A'))
    .first();
  await userRow.click();
  await userDetail;
  const drawer = page.getByRole('dialog').last();
  await expect(drawer.getByTestId('global-profile-edit')).toBeVisible({ timeout: 15_000 });
  return drawer;
}

for (const vp of viewports) {
  for (const theme of ['light', 'dark'] as const) {
    test(`P3A.3C step-up create TOTP retry (${vp.name} ${theme})`, async ({ page }) => {
      page.on('console', (msg) => {
        if (msg.type() === 'error' || msg.text().includes('STEP_UP') || msg.text().includes('IDENTITY')) {
          console.log(`[browser] ${msg.text()}`);
        }
      });
      resetP3a3cFixtureState();
      await seedStepUpAuth(page, 'en');
      await installSecurityAccessP3a3cMocks(page);
      armCreateStepUpChallenge();
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.addInitScript((th) => localStorage.setItem('synqdrive-theme-preference', th), theme);
      await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
      await openCreateForm(page);
      await page.getByTestId('create-user-email').fill('stepup@fixture.test');
      await page.getByTestId('create-user-first-name').fill('Step');
      const firstPost = page.waitForResponse(
        (res) => res.url().includes('/admin/security/users') && res.request().method() === 'POST',
      );
      let challengeOk = 0;
      page.on('response', (res) => {
        if (res.url().includes('/account/mfa/challenge') && res.request().method() === 'POST' && res.ok()) {
          challengeOk += 1;
        }
      });
      await page.getByTestId('create-user-submit').click();
      const first = await firstPost;
      expect(first.status()).toBe(403);
      await completeMfaTotp(page);
      expect(challengeOk).toBeGreaterThanOrEqual(1);
      await expect
        .poll(() => getRecordedCreateAttempts().length, { timeout: 20_000 })
        .toBe(2);
      await expect(page.getByTestId('create-user-result')).toBeVisible({ timeout: 20_000 });
      const attempts = getRecordedCreateAttempts();
      expect(attempts).toHaveLength(2);
      expect(attempts[0]?.headers['x-step-up-token']).toBeFalsy();
      expect(attempts[1]?.headers['x-step-up-token']).toBe('fixture-step-up-grant');
      expect(attempts[0]?.body).toEqual(attempts[1]?.body);
      if (vp.name === 'desktop' && theme === 'light') {
        await page.screenshot({ path: sealCEvidencePath( 'p3a3c-step-up-create-result.png') });
      }
    });
  }
}

for (const vp of viewports) {
  test(`P3A.3C step-up cancel denies mutation (${vp.name})`, async ({ page }) => {
    resetP3a3cFixtureState();
    await seedStepUpAuth(page, 'en');
    await installSecurityAccessP3a3cMocks(page);
    armCreateStepUpChallenge();
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
    await openCreateForm(page);
    await page.getByTestId('create-user-email').fill('cancel@fixture.test');
    await page.getByTestId('create-user-first-name').fill('Cancel');
    const firstPost = page.waitForResponse(
      (res) => res.url().includes('/admin/security/users') && res.request().method() === 'POST',
    );
    await page.getByTestId('create-user-submit').click();
    await firstPost;
    await expect(page.getByTestId('mfa-step-up-dialog')).toBeVisible();
    await page.getByTestId('mfa-step-up-cancel').click();
    await expect(page.getByTestId('mfa-step-up-dialog')).toBeHidden();
    expect(getRecordedCreateAttempts()).toHaveLength(1);
    await page.waitForTimeout(400);
    expect(getRecordedCreateAttempts()).toHaveLength(1);
  });
}

for (const vp of viewports) {
  for (const theme of ['light', 'dark'] as const) {
    test(`P3A.3C step-up profile patch TOTP retry (${vp.name} ${theme})`, async ({ page }) => {
      resetP3a3cFixtureState();
      await seedStepUpAuth(page, 'en');
      await installSecurityAccessMocks(page);
      await installSecurityAccessP3a3cMocks(page);
      armProfileStepUpChallenge();
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.addInitScript((th) => localStorage.setItem('synqdrive-theme-preference', th), theme);
      await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });

      const drawer = await openProfileDrawer(page);
      await drawer.getByTestId('profile-first-name').fill('Patched');
      const firstPatch = page.waitForResponse(
        (res) => res.url().includes(PROFILE_USER_ID) && res.request().method() === 'PATCH',
      );
      await drawer.getByTestId('profile-save').click();
      expect((await firstPatch).status()).toBe(403);
      await completeMfaTotp(page);
      await expect.poll(() => getRecordedPatchAttempts().length, { timeout: 20_000 }).toBe(2);
      const patches = getRecordedPatchAttempts();
      expect(patches).toHaveLength(2);
      expect(patches[0]?.headers['x-step-up-token']).toBeFalsy();
      expect(patches[1]?.headers['x-step-up-token']).toBe('fixture-step-up-grant');
      expect(patches[0]?.body).toEqual(patches[1]?.body);
      if (vp.name === 'desktop' && theme === 'light') {
        await page.screenshot({ path: sealCEvidencePath( 'p3a3c-step-up-profile.png') });
      }
    });

    test(`P3A.3C step-up profile patch recovery retry (${vp.name} ${theme})`, async ({ page }) => {
      resetP3a3cFixtureState();
      await seedStepUpAuth(page, 'en');
      await installSecurityAccessMocks(page);
      await installSecurityAccessP3a3cMocks(page);
      armProfileStepUpChallenge();
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.addInitScript((th) => localStorage.setItem('synqdrive-theme-preference', th), theme);
      await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });

      const drawer = await openProfileDrawer(page);
      await drawer.getByTestId('profile-first-name').fill('RecoveryPatch');
      const firstPatch = page.waitForResponse(
        (res) => res.url().includes(PROFILE_USER_ID) && res.request().method() === 'PATCH',
      );
      await drawer.getByTestId('profile-save').click();
      expect((await firstPatch).status()).toBe(403);
      await completeMfaRecovery(page);
      await expect.poll(() => getRecordedPatchAttempts().length, { timeout: 20_000 }).toBe(2);
      const patches = getRecordedPatchAttempts();
      expect(patches[1]?.headers['x-step-up-token']).toBe('fixture-step-up-grant');
      expect(patches[0]?.body).toEqual(patches[1]?.body);
    });
  }
}

test('P3A.3C create step-up MFA cancel prevents delayed retry', async ({ page }) => {
  resetP3a3cFixtureState();
  await seedStepUpAuth(page, 'en');
  await installSecurityAccessP3a3cMocks(page);
  armCreateStepUpChallenge();
  await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
  await openCreateForm(page);
  await page.getByTestId('create-user-email').fill('stale@fixture.test');
  await page.getByTestId('create-user-first-name').fill('Stale');
  const firstPost = page.waitForResponse(
    (res) => res.url().includes('/admin/security/users') && res.request().method() === 'POST',
  );
  await page.getByTestId('create-user-submit').click();
  await firstPost;
  await expect(page.getByTestId('mfa-step-up-dialog')).toBeVisible();
  await page.getByTestId('mfa-step-up-cancel').click();
  await expect(page.getByTestId('mfa-step-up-dialog')).toBeHidden();
  await page.waitForTimeout(800);
  expect(getRecordedCreateAttempts()).toHaveLength(1);
});

test('P3A.3C step-up create recovery-code retry (desktop)', async ({ page }) => {
  resetP3a3cFixtureState();
  await seedStepUpAuth(page, 'en');
  await installSecurityAccessP3a3cMocks(page);
  armCreateStepUpChallenge();
  await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
  await openCreateForm(page);
  await page.getByTestId('create-user-email').fill('recovery@fixture.test');
  await page.getByTestId('create-user-first-name').fill('Recovery');
  const firstPost = page.waitForResponse(
    (res) => res.url().includes('/admin/security/users') && res.request().method() === 'POST',
  );
  await page.getByTestId('create-user-submit').click();
  expect((await firstPost).status()).toBe(403);
  await completeMfaRecovery(page);
  await expect.poll(() => getRecordedCreateAttempts().length, { timeout: 20_000 }).toBe(2);
  const attempts = getRecordedCreateAttempts();
  expect(attempts[0]?.body).toEqual(attempts[1]?.body);
  expect(attempts[1]?.headers['x-step-up-token']).toBe('fixture-step-up-grant');
});

for (const vp of viewports) {
  test(`P3A.3C step-up profile cancel + editor recovery (${vp.name})`, async ({ page }) => {
    resetP3a3cFixtureState();
    await seedStepUpAuth(page, 'en');
    await installSecurityAccessMocks(page);
    await installSecurityAccessP3a3cMocks(page);
    armProfileStepUpChallenge();
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
    const drawer = await openProfileDrawer(page);
    await drawer.getByTestId('profile-first-name').fill('CancelThenRetry');
    const firstPatch = page.waitForResponse(
      (res) => res.url().includes(PROFILE_USER_ID) && res.request().method() === 'PATCH',
    );
    await drawer.getByTestId('profile-save').click();
    await firstPatch;
    await expect(page.getByTestId('mfa-step-up-dialog')).toBeVisible();
    await page.getByTestId('mfa-step-up-cancel').click();
    await expect(page.getByTestId('mfa-step-up-dialog')).toBeHidden();
    expect(getRecordedPatchAttempts()).toHaveLength(1);
    disarmProfileStepUpChallenge();
    await drawer.getByTestId('profile-first-name').fill('RetryAfterCancel');
    await expect
      .poll(async () => !(await drawer.getByTestId('profile-save').isDisabled()), { timeout: 30_000 })
      .toBe(true);
    const okPatch = page.waitForResponse(
      (res) => res.url().includes(PROFILE_USER_ID) && res.request().method() === 'PATCH' && res.ok(),
    );
    await drawer.getByTestId('profile-save').click();
    await okPatch;
    await expect
      .poll(async () => (await drawer.getByTestId('profile-first-name').isEditable()), {
        timeout: 20_000,
      })
      .toBe(true);
    expect(getRecordedPatchAttempts().length).toBeGreaterThanOrEqual(2);
  });
}

test('P3A.3C profile origin navigation invalidates step-up', async ({ page }) => {
  resetP3a3cFixtureState();
  await seedStepUpAuth(page, 'en');
  await installSecurityAccessMocks(page);
  await installSecurityAccessP3a3cMocks(page);
  armProfileStepUpChallenge();
  await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
  const drawer = await openProfileDrawer(page);
  await drawer.getByTestId('profile-first-name').fill('NavigateAway');
  const firstPatch = page.waitForResponse(
    (res) => res.url().includes(PROFILE_USER_ID) && res.request().method() === 'PATCH',
  );
  await drawer.getByTestId('profile-save').click();
  await firstPatch;
  await expect(page.getByTestId('mfa-step-up-dialog')).toBeVisible();
  await page.goto('/master?view=dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('mfa-step-up-dialog')).toBeHidden({ timeout: 10_000 });
  await page.waitForTimeout(500);
  expect(getRecordedPatchAttempts()).toHaveLength(1);
});

test('P3A.3C create origin navigation invalidates step-up', async ({ page }) => {
  resetP3a3cFixtureState();
  await seedStepUpAuth(page, 'en');
  await installSecurityAccessP3a3cMocks(page);
  armCreateStepUpChallenge();
  await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
  await openCreateForm(page);
  await page.getByTestId('create-user-email').fill('navcreate@fixture.test');
  await page.getByTestId('create-user-first-name').fill('NavCreate');
  const firstPost = page.waitForResponse(
    (res) => res.url().includes('/admin/security/users') && res.request().method() === 'POST',
  );
  await page.getByTestId('create-user-submit').click();
  await firstPost;
  await expect(page.getByTestId('mfa-step-up-dialog')).toBeVisible();
  await page.goto('/master?view=dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('mfa-step-up-dialog')).toBeHidden({ timeout: 10_000 });
  await page.waitForTimeout(500);
  expect(getRecordedCreateAttempts()).toHaveLength(1);
});

test('P3A.3C auth context invalidation during MFA challenge', async ({ page }) => {
  resetP3a3cFixtureState();
  await seedStepUpAuth(page, 'en');
  await installSecurityAccessP3a3cMocks(page);
  armCreateStepUpChallenge();
  await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
  await openCreateForm(page);
  await page.getByTestId('create-user-email').fill('authinv@fixture.test');
  await page.getByTestId('create-user-first-name').fill('AuthInv');
  const firstPost = page.waitForResponse(
    (res) => res.url().includes('/admin/security/users') && res.request().method() === 'POST',
  );
  await page.getByTestId('create-user-submit').click();
  await firstPost;
  const dialog = page.getByTestId('mfa-step-up-dialog');
  await expect(dialog).toBeVisible();
  await page.evaluate(() => {
    localStorage.removeItem('synqdrive_token');
    localStorage.removeItem('synqdrive_refresh_token');
  });
  await dialog.getByTestId('mfa-step-up-otp').pressSequentially('123456', { delay: 30 });
  await dialog.getByTestId('mfa-step-up-confirm').click();
  await page.waitForTimeout(800);
  expect(getRecordedCreateAttempts()).toHaveLength(1);
});

test('P3A.3C delayed MFA response after cancel does not retry', async ({ page }) => {
  resetP3a3cFixtureState();
  await seedStepUpAuth(page, 'en');
  await installSecurityAccessP3a3cMocks(page);
  armCreateStepUpChallenge();
  armDelayedMfaChallenge(800);
  await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
  await openCreateForm(page);
  await page.getByTestId('create-user-email').fill('delay@fixture.test');
  await page.getByTestId('create-user-first-name').fill('Delay');
  const firstPost = page.waitForResponse(
    (res) => res.url().includes('/admin/security/users') && res.request().method() === 'POST',
  );
  await page.getByTestId('create-user-submit').click();
  await firstPost;
  const dialog = page.getByTestId('mfa-step-up-dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByTestId('mfa-step-up-otp').pressSequentially('123456', { delay: 30 });
  await dialog.getByTestId('mfa-step-up-confirm').click();
  await page.waitForTimeout(50);
  await dialog.getByTestId('mfa-step-up-cancel').click();
  await expect(dialog).toBeHidden({ timeout: 5_000 });
  await page.waitForTimeout(1_200);
  expect(getRecordedCreateAttempts()).toHaveLength(1);
});

test('P3A.3C profile target-user switch invalidates step-up', async ({ page }) => {
  resetP3a3cFixtureState();
  await seedStepUpAuth(page, 'en');
  await installSecurityAccessMocks(page);
  await installSecurityAccessP3a3cMocks(page);
  armProfileStepUpChallenge();
  await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
  const drawer = await openProfileDrawer(page);
  await drawer.getByTestId('profile-first-name').fill('SwitchTarget');
  const firstPatch = page.waitForResponse(
    (res) => res.url().includes(PROFILE_USER_ID) && res.request().method() === 'PATCH',
  );
  await drawer.getByTestId('profile-save').click();
  await firstPatch;
  await expect(page.getByTestId('mfa-step-up-dialog')).toBeVisible();
  const switchDetail = page.waitForResponse(
    (res) => res.url().includes(SA_FIXTURE_USER_B.id) && res.request().method() === 'GET' && res.ok(),
    { timeout: 30_000 },
  );
  await page.goto(
    `/master?view=security-access&securityAccess=users&userId=${SA_FIXTURE_USER_B.id}`,
    { waitUntil: 'domcontentloaded' },
  );
  await switchDetail;
  await expect(page.getByTestId('mfa-step-up-dialog')).toBeHidden({ timeout: 10_000 });
  await page.waitForTimeout(400);
  expect(getRecordedPatchAttempts()).toHaveLength(1);
});

test('P3A.3C profile authoritative reload after successful PATCH', async ({ page }) => {
  resetP3a3cFixtureState();
  await seedStepUpAuth(page, 'en');
  await installSecurityAccessMocks(page);
  await installSecurityAccessP3a3cMocks(page);
  armProfileStepUpChallenge();
  await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
  const drawer = await openProfileDrawer(page);
  const originalLast = await drawer.getByTestId('profile-last-name').inputValue();
  await drawer.getByTestId('profile-first-name').fill('Authoritative');
  const firstPatch = page.waitForResponse(
    (res) => res.url().includes(PROFILE_USER_ID) && res.request().method() === 'PATCH',
  );
  await drawer.getByTestId('profile-save').click();
  await firstPatch;
  await completeMfaTotp(page);
  await expect.poll(() => getRecordedPatchAttempts().length, { timeout: 20_000 }).toBe(2);
  const auth = getAuthoritativeProfile();
  expect(auth.firstName).toBe('Authoritative');
  await expect(drawer.getByTestId('profile-first-name')).toHaveValue('Authoritative');
  await expect(drawer.getByTestId('profile-last-name')).toHaveValue(originalLast);
});