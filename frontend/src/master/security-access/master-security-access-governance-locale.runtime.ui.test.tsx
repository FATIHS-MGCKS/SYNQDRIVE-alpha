// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { LanguageProvider, translateKey } from '../../i18n/LanguageContext';
import { AppThemeProvider } from '../../context/AppThemeContext';
import { GlobalAccountLifecyclePanel } from './components/GlobalAccountLifecyclePanel';
import { userDetailFixture, waitForExpect } from './components/user-detail-drawer.ui-test-utils';
import { LOCALE_STORAGE_KEY } from '../../i18n/locales';

let activeRoot: Root | null = null;

function renderGovernanceDe() {
  localStorage.setItem(LOCALE_STORAGE_KEY, 'de');
  const detail = userDetailFixture('gov-locale-1', 'Gov User');
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  activeRoot = root;
  act(() => {
    root.render(
      createElement(
        AppThemeProvider,
        null,
        createElement(
          LanguageProvider,
          null,
          createElement(GlobalAccountLifecyclePanel, {
            userId: detail.id,
            detail,
            drawerGeneration: 1,
            isMutationTargetCurrent: () => true,
            onChanged: () => {},
          }),
        ),
      ),
    );
  });
}

describe('Security Access governance locale runtime (R02)', () => {
  afterEach(() => {
    act(() => {
      activeRoot?.unmount();
    });
    activeRoot = null;
    document.body.innerHTML = '';
  });

  it('renders German governance section title when locale is de', async () => {
    const titleDe = translateKey('de', 'master.securityAccess.governance.section.globalAccount').text;
    renderGovernanceDe();

    await waitForExpect(() => {
      expect(document.body.textContent).toContain(titleDe);
      expect(document.body.textContent).not.toContain('Global account lifecycle');
      expect(titleDe).toMatch(/Kontolebenszyklus|Globaler/);
    });
  });
});