// @vitest-environment happy-dom
import { act, createElement, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { AppThemeProvider } from '../../../context/AppThemeContext';
import { GlobalAccountLifecyclePanel } from './GlobalAccountLifecyclePanel';
import { userDetailFixture } from './user-detail-drawer.ui-test-utils';
import { createIdentityMutationsTestDouble } from './identity-mutations-test-double';

let root: Root | null = null;

async function render(ui: ReactElement) {
  const host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root!.render(
      createElement(AppThemeProvider, null, createElement(LanguageProvider, null, ui)),
    );
  });
  return host;
}

afterEach(() => {
  root?.unmount();
  root = null;
  document.body.innerHTML = '';
});

describe('GlobalAccountLifecyclePanel', () => {
  it('fails closed when lifecycle read model is missing', async () => {
    const detail = {
      ...userDetailFixture('u1', 'Test User'),
      globalAccountLifecycle: undefined,
    } as unknown as import('../types').GovernanceUserDetailDto;
    const host = await render(
      createElement(GlobalAccountLifecyclePanel, {
        userId: detail.id,
        detail,
        drawerGeneration: 1,
        identityMutations: createIdentityMutationsTestDouble(),
        isMutationTargetCurrent: () => true,
        onChanged: vi.fn(),
      }),
    );
    expect(host.querySelector('[data-testid="global-account-lifecycle-read-error"]')).toBeTruthy();
  });

  it('renders organization access usability from authoritative read model', async () => {
    const detail = userDetailFixture('u1', 'Test User');
    const host = await render(
      createElement(GlobalAccountLifecyclePanel, {
        userId: detail.id,
        detail,
        drawerGeneration: 1,
        identityMutations: createIdentityMutationsTestDouble(),
        isMutationTargetCurrent: () => true,
        onChanged: vi.fn(),
      }),
    );
    expect(host.querySelector('[data-testid="global-account-lifecycle-panel"]')).toBeTruthy();
    expect(host.textContent).toMatch(/Organization access/i);
  });
});