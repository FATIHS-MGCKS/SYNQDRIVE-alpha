import { type Page, type Route } from '@playwright/test';
import {
  installMasterSidebarMocks,
  seedMasterSidebarAuth,
} from './master-sidebar-v1-fixtures';
import type {
  ApiBusinessType,
  ApiProspectPriority,
  ApiProspectStatus,
  ProspectDetailDto,
  ProspectListItemDto,
} from '../src/lib/prospects.types';

export const PROSPECT_SMOKE_A = '00000000-0000-4000-8000-0000000000c1';
export const PROSPECT_SMOKE_B = '00000000-0000-4000-8000-0000000000c2';
export const PROSPECT_SMOKE_NOT_FOUND = '00000000-0000-4000-8000-0000000000f9';

export const PROSPECT_NAME_A = 'Prospect Smoke Alpha GmbH';
export const PROSPECT_NAME_B = 'Prospect Smoke Beta GmbH';

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

function listItem(
  id: string,
  companyName: string,
  overrides?: Partial<ProspectListItemDto>,
): ProspectListItemDto {
  const now = new Date().toISOString();
  return {
    id,
    companyName,
    businessType: 'RENTAL' as ApiBusinessType,
    status: 'NEW' as ApiProspectStatus,
    priority: 'MEDIUM' as ApiProspectPriority,
    city: 'Berlin',
    country: 'DE',
    email: 'smoke-alpha@example.com',
    phone: '+49 30 000000',
    assignedToUserId: null,
    lastContactedAt: null,
    createdAt: now,
    updatedAt: now,
    primaryLatitude: 52.52,
    primaryLongitude: 13.405,
    ...overrides,
  };
}

function detailFromList(item: ProspectListItemDto): ProspectDetailDto {
  return {
    ...item,
    website: 'https://example.com',
    contactName: 'Smoke Contact',
    fleetSizeEstimate: 12,
    notes: null,
    lockVersion: 1,
    convertedOrgId: null,
  };
}

const LIST_STORE = new Map<string, ProspectListItemDto>([
  [PROSPECT_SMOKE_A, listItem(PROSPECT_SMOKE_A, PROSPECT_NAME_A)],
  [PROSPECT_SMOKE_B, listItem(PROSPECT_SMOKE_B, PROSPECT_NAME_B, { priority: 'HIGH', status: 'QUALIFIED' })],
]);

export async function registerProspectsAdminRoutes(page: Page) {
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (!url.includes('/admin/prospects')) {
      return route.fallback();
    }

    if (method === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
    }

    if (url.includes('/csv/template') && method === 'GET') {
      const body = 'external_research_id,company_name\n';
      return route.fulfill({
        status: 200,
        contentType: 'text/csv',
        headers: { 'content-disposition': 'attachment; filename="prospects-research-template.csv"' },
        body,
      });
    }

    if (url.includes('/import/preview') && method === 'POST') {
      return json(route, {
        previewId: 'preview-e2e-smoke',
        revisionToken: 'rev-e2e-smoke',
        summary: { totalRows: 1, validRows: 1, invalidRows: 0 },
        headerIssues: [],
        rows: [
          {
            rowNumber: 2,
            valid: true,
            issues: [],
            preview: { companyName: 'CSV Row GmbH' },
          },
        ],
      });
    }

    const detailMatch = url.match(/\/admin\/prospects\/([^/?]+)(\?|$)/);
    if (detailMatch && method === 'GET' && !url.includes('/import/')) {
      const id = decodeURIComponent(detailMatch[1]);
      const row = LIST_STORE.get(id);
      if (!row) {
        return json(route, { message: 'Not found' }, 404);
      }
      return json(route, detailFromList(row));
    }

    if (/\/admin\/prospects(\?|$)/.test(url) && method === 'GET') {
      const data = [...LIST_STORE.values()];
      return json(route, {
        data,
        meta: { total: data.length, page: 1, limit: 25, totalPages: 1 },
      });
    }

    return route.fallback();
  });
}

export async function installMasterProspectsSmokeMocks(page: Page) {
  await installMasterSidebarMocks(page);
  await registerProspectsAdminRoutes(page);
}

export async function openProspectsList(
  page: Page,
  viewport: { width: number; height: number },
) {
  await seedMasterSidebarAuth(page, 'de');
  await installMasterProspectsSmokeMocks(page);
  await page.setViewportSize(viewport);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const mfaStatus = page.waitForResponse(
    (res) => res.url().includes('/account/mfa/status') && res.ok(),
    { timeout: 60_000 },
  );
  const prospectsList = page.waitForResponse(
    (res) => res.url().includes('/admin/prospects') && res.request().method() === 'GET' && res.ok(),
    { timeout: 60_000 },
  );
  await page.goto('/master?view=prospects', { waitUntil: 'domcontentloaded' });
  await mfaStatus;
  await prospectsList;
}