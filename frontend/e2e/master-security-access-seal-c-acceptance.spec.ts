import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  installSecurityAccessMocks,
  SA_AUDIT_FIXTURE_ID,
  SA_FIXTURE_USER_A,
  SA_FIXTURE_USER_INACTIVE,
  SA_FIXTURE_USER_SUSPENDED,
  seedMasterSecurityAccess,
} from './security-access-fixtures';
import { ensureSealCEvidenceDir, sealCEvidencePath } from './seal-c-evidence';

test.describe.configure({ timeout: 120_000, mode: 'serial' });

test.beforeAll(async () => {
  await ensureSealCEvidenceDir();
});

async function openUsersList(page: Page, locale: 'en' | 'de' | 'pl' = 'en') {
  await seedMasterSecurityAccess(page, 'light');
  await installSecurityAccessMocks(page);
  const mfaStatus = page.waitForResponse(
    (res) => res.url().includes('/account/mfa/status') && res.ok(),
    { timeout: 60_000 },
  );
  await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
  await mfaStatus;
  await expect(page.getByTestId('security-access-hub')).toBeVisible({ timeout: 60_000 });
  if (locale !== 'en') {
    await page.getByRole('button', { name: /language|sprache|język/i }).click().catch(() => undefined);
  }
}

test('SEAL-C1 canonical route deep link drawer and history @desktop-1440', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openUsersList(page);

  await expect(page.getByTestId('security-access-tab-users')).toBeVisible();
  await page.getByTestId('security-access-tab-users').click();
  await expect(page).toHaveURL(/securityAccess=users/);

  const deepLink = page.waitForResponse(
    (res) => res.url().includes(SA_FIXTURE_USER_A.id) && res.request().method() === 'GET' && res.ok(),
    { timeout: 30_000 },
  );
  await page.goto(`/master?view=security-access&securityAccess=users&userId=${SA_FIXTURE_USER_A.id}`, {
    waitUntil: 'domcontentloaded',
  });
  await deepLink;
  const drawer = page.getByRole('dialog').first();
  await expect(drawer.getByText(SA_FIXTURE_USER_A.email)).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: sealCEvidencePath( 'seal-c-users-list-deep-link-drawer.png'), fullPage: true });

  await page.goBack();
  await expect(drawer.getByText(SA_FIXTURE_USER_A.email)).toBeHidden({ timeout: 15_000 });
  await page.goForward();
  await expect(drawer.getByText(SA_FIXTURE_USER_A.email)).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('Escape');
  await expect(drawer.getByText(SA_FIXTURE_USER_A.email)).toBeHidden({ timeout: 10_000 });
});

test('SEAL-C1 master-admins tab variant', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openUsersList(page);
  const maTab = page.getByTestId('security-access-tab-master-admins');
  await expect(maTab).toBeVisible();
  const listReq = page.waitForResponse(
    (res) => {
      const url = new URL(res.url());
      return (
        res.request().method() === 'GET' &&
        url.pathname.endsWith('/admin/security/users') &&
        url.searchParams.get('platformRole') === 'MASTER_ADMIN'
      );
    },
    { timeout: 30_000 },
  );
  await maTab.click();
  await listReq;
  await expect(page.getByText('Fixture Master Admin').first()).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: sealCEvidencePath( 'seal-c-master-admins-list.png'), fullPage: true });
});

test('SEAL-C2 global lifecycle INACTIVE vs SUSPENDED presentation', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openUsersList(page);

  for (const user of [SA_FIXTURE_USER_INACTIVE, SA_FIXTURE_USER_SUSPENDED] as const) {
    const detail = page.waitForResponse(
      (res) => res.url().includes(user.id) && res.request().method() === 'GET' && res.ok(),
      { timeout: 30_000 },
    );
    await page.goto(`/master?view=security-access&securityAccess=users&userId=${user.id}`, {
      waitUntil: 'domcontentloaded',
    });
    await detail;
    const drawer = page.getByRole('dialog').first();
    await expect(drawer.getByText(user.email)).toBeVisible({ timeout: 20_000 });
    await expect(drawer.getByTestId('global-account-lifecycle-panel')).toBeVisible();
    if (user.id === SA_FIXTURE_USER_INACTIVE.id) {
      await expect(drawer.getByTestId('global-lifecycle-reactivate')).toBeVisible();
      await expect(drawer.getByTestId('global-lifecycle-deactivate')).toBeHidden();
      await page.screenshot({
        path: sealCEvidencePath( 'seal-c-lifecycle-inactive.png'),
        fullPage: true,
      });
    } else {
      await expect(drawer.getByTestId('global-lifecycle-reactivate')).toBeVisible();
      await expect(drawer.getByTestId('global-lifecycle-suspend')).toBeHidden();
      await page.screenshot({
        path: sealCEvidencePath( 'seal-c-lifecycle-suspended.png'),
        fullPage: true,
      });
    }
    await page.keyboard.press('Escape');
  }
});

test('SEAL-C5 audit navigation from privileged activity uses authoritative audit id', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openUsersList(page);
  const detail = page.waitForResponse(
    (res) => res.url().includes(SA_FIXTURE_USER_A.id) && res.request().method() === 'GET' && res.ok(),
    { timeout: 30_000 },
  );
  await page.goto(`/master?view=security-access&securityAccess=users&userId=${SA_FIXTURE_USER_A.id}`, {
    waitUntil: 'domcontentloaded',
  });
  await detail;
  const drawer = page.getByRole('dialog').first();
  await expect(drawer.getByText('MFA reset (fixture)')).toBeVisible({ timeout: 15_000 });
  const auditDetail = page.waitForResponse(
    (res) => res.url().includes(`/admin/activity-log/${SA_AUDIT_FIXTURE_ID}`) && res.ok(),
    { timeout: 30_000 },
  );
  await drawer.getByRole('button', { name: 'MFA reset (fixture)' }).click();
  await auditDetail;
  await expect(page).toHaveURL(new RegExp(SA_AUDIT_FIXTURE_ID));
  const auditDrawer = page.getByRole('dialog').last();
  await expect(auditDrawer.getByText(/MFA_RESET_OTHER_USER|SUCCESS/i)).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: sealCEvidencePath( 'seal-c-audit-drawer.png'), fullPage: true });
});

test('SEAL-C7 localization smoke de and pl', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const locale of ['de', 'pl'] as const) {
    const { seedMasterSidebarAuth } = await import('./master-sidebar-v1-fixtures');
    await seedMasterSidebarAuth(page, locale === 'pl' ? 'en' : 'de');
    if (locale === 'pl') {
      await page.addInitScript(() => localStorage.setItem('synqdrive.locale', 'pl'));
    }
    await installSecurityAccessMocks(page);
    await page.addInitScript((th) => localStorage.setItem('synqdrive-theme-preference', th), 'light');
    await page.goto('/master?view=security-access&securityAccess=users', { waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('security-access-hub')).toBeVisible({ timeout: 60_000 });
    const hubText = await page.getByTestId('security-access-hub').innerText();
    expect(hubText).not.toMatch(/master\.securityAccess\./);
    await page.screenshot({
      path: sealCEvidencePath( `seal-c-locale-${locale}-mobile.png`),
      fullPage: true,
    });
  }
});