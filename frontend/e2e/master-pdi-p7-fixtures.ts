import { type Page, type Route } from '@playwright/test';
import {
  installMasterSidebarMocks,
  seedMasterSidebarAuth,
} from './master-sidebar-v1-fixtures';
import type {
  PhysicalDeviceDetailDto,
  PhysicalDeviceListItemDto,
  PhysicalDeviceListResponseDto,
  PhysicalDeviceStockSummaryDto,
} from '../src/lib/physical-device-inventory.types';

function json(route: Route, body: unknown, status = 200) {
  return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
}

/** Stable ids for P7 Playwright certification (valid UUID shape for deep links). */
export const PDI_E2E_DEVICE_A = '11111111-1111-4111-8111-111111111101';
export const PDI_E2E_DEVICE_B = '22222222-2222-4222-8222-222222222222';

function listItem(
  id: string,
  internalInventoryNumber: string,
  status: PhysicalDeviceListItemDto['status'] = 'AVAILABLE',
): PhysicalDeviceListItemDto {
  return {
    id,
    internalInventoryNumber,
    manufacturer: 'Ruptela',
    modelCode: 'RUPTELA_R1',
    serialNumberMasked: 'R1-1***0001',
    imeiMasked: null,
    ownerOrganizationId: null,
    warehouseLocation: 'WH-EU-01',
    status,
    identityStatus: 'VERIFIED',
    recordedAt: '2026-10-15T10:00:00.000Z',
    currentVehicleId: null,
    installEligible: false,
  };
}

export const pdiE2eSummaryFixture: PhysicalDeviceStockSummaryDto = {
  total: 75,
  byStatus: {
    AVAILABLE: 70,
    RESERVED: 0,
    INSTALLED: 5,
    PENDING_RETURN: 0,
    DEFECTIVE: 0,
    LOST: 0,
    RETIRED: 0,
  },
  byModel: {
    RUPTELA_R1: 75,
    RUPTELA_AIR_ONE: 0,
    SMART5: 0,
    OTHER: 0,
  },
  byWarehouseLocation: [{ warehouseLocation: 'WH-EU-01', count: 75 }],
  identitySummary: {
    evaluatedAt: '2026-10-22T10:00:00.000Z',
    matchCount: 70,
    driftCount: 0,
    unconfirmedCount: 5,
  },
};

function buildDetail(base: PhysicalDeviceListItemDto): PhysicalDeviceDetailDto {
  return {
    ...base,
    intakeNotes: 'E2E fixture device',
    identityEvidenceSummary: null,
    activeInstallAssignmentId: null,
    assignmentHistory: [],
    auditHistory: [],
  };
}

const pdiDetailById = new Map<string, PhysicalDeviceDetailDto>([
  [PDI_E2E_DEVICE_A, buildDetail(listItem(PDI_E2E_DEVICE_A, 'PDI-E2E-0001', 'AVAILABLE'))],
  [PDI_E2E_DEVICE_B, buildDetail(listItem(PDI_E2E_DEVICE_B, 'PDI-E2E-0002', 'INSTALLED'))],
]);

function synthesizePageItems(offset: number, limit: number, status?: string | null): PhysicalDeviceListItemDto[] {
  const total = 75;
  const items: PhysicalDeviceListItemDto[] = [];
  for (let i = 0; i < total; i += 1) {
    const id = i === 0 ? PDI_E2E_DEVICE_A : i === 1 ? PDI_E2E_DEVICE_B : `33333333-3333-4333-8333-${String(i).padStart(12, '0')}`;
    const inv = i === 0 ? 'PDI-E2E-0001' : i === 1 ? 'PDI-E2E-0002' : `PDI-E2E-${String(i + 1).padStart(4, '0')}`;
    const st: PhysicalDeviceListItemDto['status'] =
      i === 1 ? 'INSTALLED' : status === 'INSTALLED' ? 'INSTALLED' : 'AVAILABLE';
    if (status === 'INSTALLED' && st !== 'INSTALLED') continue;
    items.push(listItem(id, inv, st));
  }
  return items.slice(offset, offset + limit);
}

function listResponseFromUrl(url: string): PhysicalDeviceListResponseDto {
  const parsed = new URL(url);
  const offset = Number(parsed.searchParams.get('offset') ?? '0');
  const limit = Number(parsed.searchParams.get('limit') ?? '50');
  const status = parsed.searchParams.get('status');
  const pageItems = synthesizePageItems(offset, limit, status);
  const filteredTotal = status === 'INSTALLED' ? 5 : 75;
  return {
    items: pageItems,
    total: filteredTotal,
    limit,
    offset,
    hasMore: offset + pageItems.length < filteredTotal,
  };
}

const PDI_P7_MOCKS_INSTALLED = Symbol('masterPdiP7MocksInstalled');

export async function installMasterPdiP7Mocks(page: Page) {
  if ((page as unknown as Record<symbol, boolean>)[PDI_P7_MOCKS_INSTALLED]) {
    return;
  }
  (page as unknown as Record<symbol, boolean>)[PDI_P7_MOCKS_INSTALLED] = true;
  await installMasterSidebarMocks(page);
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    const method = route.request().method();
    if (method !== 'GET') {
      return route.fallback();
    }
    if (url.includes('/admin/physical-device-inventory/summary')) {
      return json(route, pdiE2eSummaryFixture);
    }
    if (url.includes('/admin/physical-device-inventory/identity-monitoring/live-snapshot')) {
      return json(route, {
        evaluatedAt: '2026-10-22T10:00:00.000Z',
        evaluationScope: 'RUPTELA_R1_ACTIVE_INSTALL',
        lastSuccessfulDimoVehicleSyncAt: '2026-10-22T09:46:12.000Z',
        inventoryRegisteredCount: 75,
        inventoryInstalledCount: 5,
        summary: pdiE2eSummaryFixture.identitySummary,
        devices: [],
        note: 'pdi-e2e-fixture',
      });
    }
    const detailMatch = url.match(/\/admin\/physical-device-inventory\/devices\/([0-9a-f-]{36})/i);
    if (detailMatch && !url.includes('manual-intake')) {
      const id = detailMatch[1];
      const known = pdiDetailById.get(id);
      if (known) {
        return json(route, known);
      }
      return json(route, buildDetail(listItem(id, 'PDI-E2E-UNKNOWN', 'AVAILABLE')));
    }
    if (url.includes('/admin/physical-device-inventory/devices')) {
      return json(route, listResponseFromUrl(url));
    }
    return route.fallback();
  });
}

export async function openPhysicalDeviceInventoryHub(
  page: Page,
  search = '?view=device-inventory',
  viewport?: { width: number; height: number },
) {
  await seedMasterSidebarAuth(page, 'en');
  await installMasterPdiP7Mocks(page);
  const size = viewport ?? { width: 1440, height: 900 };
  await page.setViewportSize(size);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const mfaStatus = page.waitForResponse(
    (res) => res.url().includes('/account/mfa/status') && res.ok(),
    { timeout: 60_000 },
  );
  await page.goto(`/master${search}`, { waitUntil: 'domcontentloaded' });
  await mfaStatus;
}