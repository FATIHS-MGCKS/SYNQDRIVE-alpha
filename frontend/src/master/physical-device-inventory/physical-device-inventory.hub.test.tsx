// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../i18n/LanguageContext';
import { PhysicalDeviceInventoryHub } from './PhysicalDeviceInventoryHub';
import {
  physicalDeviceListFixture,
  physicalDeviceSummaryFixture,
} from '../../lib/physical-device-inventory.fixtures';

const { summaryMock, listDevicesMock, snapshotMock } = vi.hoisted(() => ({
  summaryMock: vi.fn(async () => ({
    ...physicalDeviceSummaryFixture,
    identitySummary: {
      evaluatedAt: '2026-10-22T10:00:00.000Z',
      matchCount: 2,
      driftCount: 0,
      unconfirmedCount: 1,
    },
  })),
  listDevicesMock: vi.fn(async () => ({
    ...physicalDeviceListFixture,
    items: [
      {
        ...physicalDeviceListFixture.items[0],
        ownerOrganizationId: 'org-1',
        ownerOrganization: { organizationId: 'org-1', displayName: 'Acme Fleet' },
      },
    ],
  })),
  snapshotMock: vi.fn(async () => ({
    evaluatedAt: '2026-10-22T10:00:00.000Z',
    evaluationScope: 'RUPTELA_R1_ACTIVE_INSTALL',
    lastSuccessfulDimoVehicleSyncAt: '2026-10-22T09:46:12.000Z',
    inventoryRegisteredCount: 3,
    inventoryInstalledCount: 3,
    summary: { matchCount: 3, driftCount: 0, unconfirmedCount: 0 },
    devices: [
      {
        physicalDeviceId: 'dev-contract-1',
        vehicleId: 'veh-1',
        vehicleLabel: 'Test vehicle',
        dimoTokenId: 42,
        expectedSerialMasked: 'R1-1***0068',
        observedSerialMasked: 'R1-1***0068',
        mirrorSyncedAt: null,
        identityStatus: 'MATCH',
        confidence: 'CONFIRMED',
        detailCodes: [],
        evidenceStale: false,
      },
    ],
    note: 'test',
  })),
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

vi.mock('../../lib/api', () => ({
  api: {
    admin: {
      physicalDeviceInventory: {
        summary: summaryMock,
        listDevices: listDevicesMock,
        manualIntake: vi.fn(),
        getDevice: vi.fn(),
        vehicleInstallSearch: vi.fn(),
        identityMonitoringLiveSnapshot: snapshotMock,
      },
    },
  },
}));

vi.mock('./PhysicalDeviceDetailDrawer', () => ({
  PhysicalDeviceDetailDrawer: () => null,
}));

describe('PhysicalDeviceInventoryHub', () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;

  beforeEach(() => {
    summaryMock.mockClear();
    listDevicesMock.mockClear();
    snapshotMock.mockClear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('loads unified hub with pagination params and renders inventory row', async () => {
    await act(async () => {
      root.render(
        createElement(LanguageProvider, {
          children: createElement(PhysicalDeviceInventoryHub, { organizations: [] }),
        }),
      );
    });

    await act(async () => {
      await Promise.resolve();
    });

    expect(summaryMock).toHaveBeenCalled();
    expect(listDevicesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        limit: 50,
        offset: 0,
        sortBy: 'recordedAt',
        sortOrder: 'desc',
      }),
    );
    expect(snapshotMock).toHaveBeenCalled();
    expect(container.querySelector('[data-testid="physical-device-inventory-hub"]')).toBeTruthy();
    expect(container.textContent).toContain('R1-1***0068');
    expect(container.textContent).toContain('PDI-CONTRACT-001');
    expect(container.textContent).not.toContain('Device identity monitoring');
    expect(container.textContent).toContain('42');
  });

  it('forwards orgId on organization drilldown', async () => {
    const onNavigateView = vi.fn();
    await act(async () => {
      root.render(
        createElement(LanguageProvider, {
          children: createElement(PhysicalDeviceInventoryHub, {
            organizations: [{ id: 'org-1', company_name: 'Acme Fleet' } as never],
            onNavigateView,
          }),
        }),
      );
    });
    await act(async () => {
      await Promise.resolve();
    });
    const orgButton = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Acme Fleet'),
    );
    expect(orgButton).toBeTruthy();
    await act(async () => {
      orgButton!.click();
    });
    expect(onNavigateView).toHaveBeenCalledWith('organizations', { orgId: 'org-1' });
  });
});