/**
 * Master Admin Acquisition (prospects) smoke — PRS-U-P5-009 / PRS-DV-003 / PRS-F-010.
 */
import { expect, test } from '@playwright/test';
import {
  PROSPECT_NAME_A,
  PROSPECT_NAME_B,
  PROSPECT_SMOKE_A,
  PROSPECT_SMOKE_NOT_FOUND,
  installMasterProspectsSmokeMocks,
  openProspectsList,
} from './master-prospects-smoke-fixtures';
import { openMasterSidebarView, seedMasterSidebarAuth } from './master-sidebar-v1-fixtures';

test.describe.configure({ timeout: 120_000 });

test.describe('Master prospects acquisition smoke', () => {
  test('sidebar navigation loads prospects list (viewport from project)', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 1280;
    const height = testInfo.project.use.viewport?.height ?? 800;
    await openProspectsList(page, { width, height });

    await expect(page).toHaveURL(/view=prospects/);
    await expect(page.getByRole('heading', { name: 'Akquise', exact: true })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByRole('row').filter({ hasText: PROSPECT_NAME_A })).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: PROSPECT_NAME_B })).toBeVisible();
  });

  test('list row opens quick-view drawer', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 1280;
    const height = testInfo.project.use.viewport?.height ?? 800;
    await openProspectsList(page, { width, height });

    await page.getByRole('row').filter({ hasText: PROSPECT_NAME_A }).click();
    await expect(page).toHaveURL(new RegExp(`prospectId=${PROSPECT_SMOKE_A}`));
    await expect(page).toHaveURL(/detailMode=drawer/);
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('heading', { name: PROSPECT_NAME_A })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Vollansicht öffnen' })).toBeVisible();
  });

  test('direct deep link opens full-page detail', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 1280;
    const height = testInfo.project.use.viewport?.height ?? 800;
    await seedMasterSidebarAuth(page, 'de');
    await installMasterProspectsSmokeMocks(page);
    await page.setViewportSize({ width, height });
    const mfaStatus = page.waitForResponse(
      (res) => res.url().includes('/account/mfa/status') && res.ok(),
      { timeout: 60_000 },
    );
    const detail = page.waitForResponse(
      (res) => res.url().includes(PROSPECT_SMOKE_A) && res.request().method() === 'GET' && res.ok(),
      { timeout: 60_000 },
    );
    await page.goto(
      `/master?view=prospects&prospectId=${encodeURIComponent(PROSPECT_SMOKE_A)}`,
      { waitUntil: 'domcontentloaded' },
    );
    await mfaStatus;
    await detail;
    await expect(page.getByRole('heading', { name: PROSPECT_NAME_A })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Zurück zur Liste' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Akquise', exact: true })).not.toBeVisible();
  });

  test('invalid prospectId fails closed', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 1280;
    const height = testInfo.project.use.viewport?.height ?? 800;
    await openProspectsList(page, { width, height });
    await page.evaluate(() => {
      const params = new URLSearchParams(window.location.search);
      params.set('prospectId', 'not-a-valid-uuid');
      const qs = params.toString();
      window.history.pushState(null, '', `${window.location.pathname}?${qs}`);
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page.getByText('Ungültiger Akquise-Link')).toBeVisible({ timeout: 15_000 });
  });

  test('valid id not found surfaces not-found state', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 1280;
    const height = testInfo.project.use.viewport?.height ?? 800;
    await seedMasterSidebarAuth(page, 'de');
    await installMasterProspectsSmokeMocks(page);
    await page.setViewportSize({ width, height });
    const mfaStatus = page.waitForResponse(
      (res) => res.url().includes('/account/mfa/status') && res.ok(),
      { timeout: 60_000 },
    );
    const detail404 = page.waitForResponse(
      (res) => res.url().includes(PROSPECT_SMOKE_NOT_FOUND) && res.status() === 404,
      { timeout: 60_000 },
    );
    await page.goto(
      `/master?view=prospects&prospectId=${encodeURIComponent(PROSPECT_SMOKE_NOT_FOUND)}`,
      { waitUntil: 'domcontentloaded' },
    );
    await mfaStatus;
    await detail404;
    await expect(page.getByText('Kontakt nicht gefunden')).toBeVisible();
  });

  test('import dialog opens and template download hits API', async ({ page }, testInfo) => {
    const width = testInfo.project.use.viewport?.width ?? 1280;
    const height = testInfo.project.use.viewport?.height ?? 800;
    await openProspectsList(page, { width, height });

    await page.getByRole('button', { name: 'CSV importieren' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Research-CSV importieren' })).toBeVisible();

    const template = page.waitForResponse(
      (res) => res.url().includes('/csv/template') && res.ok(),
      { timeout: 30_000 },
    );
    await page.getByRole('button', { name: 'Leere Vorlage herunterladen' }).click();
    await template;
  });

  test('sidebar group link opens prospects list', async ({ page }) => {
    await seedMasterSidebarAuth(page, 'de');
    await installMasterProspectsSmokeMocks(page);
    await openMasterSidebarView(page, 'dashboard', { width: 1280, height: 800 });
    await page.getByRole('button', { name: 'Produkte & Business' }).click();
    const prospectsList = page.waitForResponse(
      (res) => res.url().includes('/admin/prospects') && res.request().method() === 'GET' && res.ok(),
      { timeout: 60_000 },
    );
    await page.getByRole('button', { name: 'Akquise Center' }).click();
    await prospectsList;
    await expect(page).toHaveURL(/view=prospects/);
    await expect(page.getByRole('row').filter({ hasText: PROSPECT_NAME_A })).toBeVisible();
  });
});