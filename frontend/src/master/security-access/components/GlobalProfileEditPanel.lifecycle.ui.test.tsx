// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../../../i18n/LanguageContext';
import { AppThemeProvider } from '../../../context/AppThemeContext';
import { GlobalProfileEditPanel } from './GlobalProfileEditPanel';
import { api } from '../../../lib/api';

const updateUserProfile = vi.fn();
const getUser = vi.fn();

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), message: vi.fn() },
}));

vi.mock('../../../lib/api', () => ({
  api: {
    admin: {
      securityAccess: {
        updateUserProfile: (...args: unknown[]) => updateUserProfile(...args),
        getUser: (...args: unknown[]) => getUser(...args),
      },
    },
  },
}));

function setInputValue(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
  setter?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function wrap(ui: React.ReactNode) {
  return createElement(AppThemeProvider, null, createElement(LanguageProvider, null, ui));
}

const baseProfile = {
  name: 'Before',
  firstName: 'Before',
  lastName: 'User',
  phone: null,
  mobile: null,
  address: null,
  language: 'en',
  timezone: 'Europe/Berlin',
  dateFormat: 'DD.MM.YYYY',
};

describe('GlobalProfileEditPanel submit intent lifecycle (C02)', () => {
  let root: Root;
  let container: HTMLDivElement;
  const runWithStepUp = vi.fn();
  const isPendingFor = vi.fn().mockReturnValue(false);
  const clearPendingIf = vi.fn();

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    updateUserProfile.mockReset();
    getUser.mockReset();
    runWithStepUp.mockReset();
    isPendingFor.mockReturnValue(false);
  });

  afterEach(() => {
    root.unmount();
    container.remove();
  });

  it('retains frozen PATCH payload and operation key across React effects after ambiguous failure', async () => {
    let capturedOpKey = '';
    runWithStepUp
      .mockRejectedValueOnce(new Error('TypeError: fetch failed'))
      .mockImplementationOnce(async ({ op, onSuccess }) => {
        await api.admin.securityAccess.updateUserProfile(op.userId, op.patch);
        await onSuccess();
      });

    getUser.mockResolvedValue({
      id: 'uid',
      globalProfile: { ...baseProfile, firstName: 'Edited', name: 'Edited' },
    });
    updateUserProfile.mockResolvedValue({ user: { id: 'uid' } });

    await act(async () => {
      root.render(
        wrap(
          createElement(GlobalProfileEditPanel, {
            userId: 'uid',
            detail: { id: 'uid', globalProfile: baseProfile } as never,
            drawerGeneration: 1,
            onSaved: () => {},
            isMutationTargetCurrent: () => true,
            identityMutations: { runWithStepUp, isPendingFor, clearPendingIf },
          }),
        ),
      );
    });

    const first = document.querySelector('[data-testid="profile-first-name"]') as HTMLInputElement;
    await act(async () => {
      setInputValue(first, 'Edited');
      (document.querySelector('[data-testid="profile-save"]') as HTMLButtonElement)?.click();
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(runWithStepUp).toHaveBeenCalledTimes(1);
    capturedOpKey = runWithStepUp.mock.calls[0][0].op.operationKey;

    await act(async () => {
      setInputValue(first, 'Edited-evil');
    });

    await act(async () => {
      (document.querySelector('[data-testid="profile-save"]') as HTMLButtonElement)?.click();
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(runWithStepUp).toHaveBeenCalledTimes(2);
    expect(runWithStepUp.mock.calls[1][0].op.operationKey).toBe(capturedOpKey);
    expect(runWithStepUp.mock.calls[1][0].op.patch).toEqual(runWithStepUp.mock.calls[0][0].op.patch);
    expect(updateUserProfile).toHaveBeenCalledWith(
      'uid',
      expect.objectContaining({ firstName: 'Edited', idempotencyKey: capturedOpKey }),
    );
    expect(updateUserProfile.mock.calls[0][1].firstName).not.toBe('Edited-evil');
  });
});