import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';
import {
  installMasterSidebarMocks,
  openMasterSidebarView,
  seedMasterSidebarAuth,
} from './master-sidebar-v1-fixtures';
import { p2aScenarioFixture, type P2aScenarioId } from './master-dashboard-p2a-r3-fixtures';
import { assertScenarioSemantics } from './master-dashboard-p2a-r3-expectations';

/** Archived P0 baseline fingerprints (E03 desktop light, 2026-11-30). */
export const HISTORICAL_COLOR_CONTRAST_FINGERPRINTS = [
  'color-contrast:.flex-wrap.gap-2.items-center > .sq-chip-neutral.sq-chip',
  'color-contrast:.space-y-2.min-w-0 > .flex-wrap.gap-2.items-center > .text-xs.text-muted-foreground',
  'color-contrast:.text-\\[12px\\][aria-live="polite"]',
  'color-contrast:.underline',
  'color-contrast:.space-y-2.min-w-0 > .text-xs',
  'color-contrast:.flex-wrap.gap-2.items-center > .sq-chip-critical.sq-chip',
  'color-contrast:.sq-chip-critical',
  'color-contrast:.font-medium.text-xs.text-muted-foreground',
  'color-contrast:.space-y-1.flex-1.min-w-0 > .text-xs',
  'color-contrast:.hover\\:underline.text-\\[color\\:var\\(--brand\\)\\].text-xs',
  'color-contrast:div:nth-child(2) > .hover\\:bg-muted\\/30.py-3.text-left > .sq-chip-neutral.sq-chip',
  'color-contrast:div:nth-child(4) > .hover\\:bg-muted\\/30.py-3.text-left > .sq-chip-neutral.sq-chip',
  'color-contrast:.mt-0\\.5.text-xs',
  'color-contrast:.hover\\:bg-muted\\/40 > .sq-chip-warning.sq-chip',
] as const;

export const P2C4_CHIP_CLASSES = [
  'sq-chip-info',
  'sq-chip-success',
  'sq-chip-watch',
  'sq-chip-warning',
  'sq-chip-critical',
  'sq-chip-neutral',
  'sq-chip-nodata',
  'sq-chip-ai',
] as const;

/** WCAG 2.2 text contrast requirement from computed px + weight. */
/** Reuse the worker-launched browser (CI installs chromium for GATE_FRONTEND_DASHBOARD). */
export function playwrightWorkerBrowser(page: Page): Browser {
  const browser = page.context().browser();
  expect(browser, 'Playwright worker browser required for isolated contexts').not.toBeNull();
  return browser!;
}

export function wcagTextContrastRequirement(fontSizePx: number, fontWeight: number): number {
  const bold = fontWeight >= 700;
  const largeText = fontSizePx >= 24 || (fontSizePx >= 18.67 && bold);
  return largeText ? 3 : 4.5;
}

export function seriousCriticalFingerprints(
  violations: Array<{ id: string; impact?: string | null; nodes: Array<{ target: string[] }> }>,
): string[] {
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .flatMap((v) => v.nodes.map((n) => `${v.id}:${n.target[0] ?? ''}`));
}

export type ContrastSample = {
  label: string;
  ratio: number;
  foreground: string;
  background: string;
  fontSizePx: number;
  fontWeight?: number;
  required: number;
  pass: boolean;
};

export type ContrastMatrixRow = {
  scenario: string;
  viewport: string;
  theme: 'light' | 'dark';
  axeSerious: number;
  axeCritical: number;
  axeFingerprints: string[];
  pass: boolean;
  isolation: {
    themeVerified: boolean;
    viewportVerified: boolean;
    scenarioVerified: boolean;
    loadingObserved: boolean;
    e16RefreshVerified?: boolean;
  };
};

export type SharedConsumerRow = {
  product: 'master-dashboard' | 'rental-vehicle-detail' | 'master-platform-ops';
  theme: 'light' | 'dark';
  chipsMeasured: number;
  samples: ContrastSample[];
  pass: boolean;
};

async function routeOperational(
  page: Page,
  scenario: P2aScenarioId,
  { delayFirstMs = 0 }: { delayFirstMs?: number } = {},
) {
  let first = true;
  await page.route('**/admin/dashboard/operational', async (route) => {
    if (delayFirstMs > 0 && first) {
      first = false;
      await new Promise((r) => setTimeout(r, delayFirstMs));
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(p2aScenarioFixture(scenario)),
    });
  });
}

export async function createIsolatedMasterDashboardPage(
  browser: Browser,
  scenario: P2aScenarioId,
  theme: 'light' | 'dark',
  viewport: { width: number; height: number },
  options: { exerciseLoading?: boolean } = {},
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    colorScheme: theme,
  });
  const page = await context.newPage();
  await page.addInitScript(
    ({ th }) => {
      localStorage.setItem('synqdrive.locale', 'en');
      localStorage.setItem('synqdrive-theme-preference', th);
    },
    { th: theme },
  );
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await seedMasterSidebarAuth(page, 'en');
  await installMasterSidebarMocks(page);
  await routeOperational(page, scenario, {
    delayFirstMs: options.exerciseLoading ? 280 : 0,
  });
  return { context, page };
}

export async function createIsolatedE16Page(
  browser: Browser,
  theme: 'light' | 'dark',
  viewport: { width: number; height: number },
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    colorScheme: theme,
  });
  const page = await context.newPage();
  const good = p2aScenarioFixture('E03');
  const callBox = { calls: 0 };
  await page.addInitScript(
    ({ th }) => {
      localStorage.setItem('synqdrive.locale', 'en');
      localStorage.setItem('synqdrive-theme-preference', th);
    },
    { th: theme },
  );
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
  await seedMasterSidebarAuth(page, 'en');
  await installMasterSidebarMocks(page);
  await page.route('**/admin/dashboard/operational', async (route) => {
    callBox.calls += 1;
    if (callBox.calls === 1) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(good),
      });
    }
    return route.fulfill({
      status: 500,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'refresh failed' }),
    });
  });
  return { context, page };
}

export async function assertMatrixCellContext(
  page: Page,
  scenario: P2aScenarioId,
  theme: 'light' | 'dark',
  viewport: { width: number; height: number },
) {
  const size = page.viewportSize();
  expect(size?.width, 'viewport width').toBe(viewport.width);
  expect(size?.height, 'viewport height').toBe(viewport.height);
  const themeState = await page.evaluate(() => ({
    darkClass: document.documentElement.classList.contains('dark'),
    preference: localStorage.getItem('synqdrive-theme-preference'),
  }));
  expect(themeState.preference, 'theme preference').toBe(theme);
  expect(themeState.darkClass, 'document dark class').toBe(theme === 'dark');
  await assertScenarioSemantics(page, scenario, 'en');
}

export async function openDashboardWithLoadingObservation(
  page: Page,
  theme: 'light' | 'dark',
  viewport: { width: number; height: number },
  exerciseLoading: boolean,
): Promise<boolean> {
  const nav = openMasterSidebarView(page, 'dashboard', {
    width: viewport.width,
    height: viewport.height,
    theme,
  });
  let loadingObserved = false;
  if (exerciseLoading) {
    const skeleton = page.locator('[data-slot="skeleton"], .animate-pulse').first();
    loadingObserved = await skeleton.isVisible({ timeout: 2_500 }).catch(() => false);
  }
  await nav;
  await expect(page.locator('section[aria-labelledby="dashboard-status-hero"]')).toBeVisible({
    timeout: 20_000,
  });
  return loadingObserved;
}

export async function runE16FailedRefreshFlow(page: Page, viewport: { width: number; height: number }, theme: 'light' | 'dark') {
  await openMasterSidebarView(page, 'dashboard', { width: viewport.width, height: viewport.height, theme });
  await expect(page.getByText(/Critical|active issues/i).first()).toBeVisible();
  const refreshBtn = page.getByRole('button', { name: /Refresh dashboard/i }).first();
  const refreshCall = page.waitForResponse((r) => r.url().includes('/admin/dashboard/operational'), {
    timeout: 15_000,
  });
  await refreshBtn.click();
  await refreshCall;
  const statusRegion = page.getByRole('region', { name: /Platform status/i });
  await expect(statusRegion.getByText(/Data may be outdated/i)).toBeVisible({ timeout: 15_000 });
  await expect(statusRegion.getByText(/Unknown/i).first()).toBeVisible();
  await expect(page.getByText(/BullMQ failed jobs|active issues/i).first()).toBeVisible();
}

export async function maybeExpandPlatformGroup(page: Page, scenario: P2aScenarioId) {
  if (scenario !== 'E11' && scenario !== 'E03') return;
  const coreBtn = page.locator('button[aria-expanded]').filter({ hasText: /Core/i }).first();
  await expect(coreBtn).toBeVisible();
  await coreBtn.click();
  await expect(coreBtn).toHaveAttribute('aria-expanded', 'true');
}

/** Contrast math in page (composited backgrounds). */
const CONTRAST_EVAL_BODY = `
  function resolveColor(css) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return css;
    ctx.fillStyle = '#000000';
    ctx.fillStyle = css;
    return ctx.fillStyle;
  }
  function parseRgb(css) {
    const resolved = resolveColor(css);
    const hex = resolved.match(/^#([0-9a-f]{6})$/i);
    if (hex) {
      const raw = hex[1];
      return [parseInt(raw.slice(0, 2), 16), parseInt(raw.slice(2, 4), 16), parseInt(raw.slice(4, 6), 16), 1];
    }
    const m = resolved.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] != null ? Number(m[4]) : 1];
  }
  function relLum(rgb) {
    const ch = rgb.map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }
  function composite(fg, bg) {
    const a = fg[3] + bg[3] * (1 - fg[3]);
    if (a <= 0) return [0, 0, 0];
    return [
      (fg[0] * fg[3] + bg[0] * bg[3] * (1 - fg[3])) / a,
      (fg[1] * fg[3] + bg[1] * bg[3] * (1 - fg[3])) / a,
      (fg[2] * fg[3] + bg[2] * bg[3] * (1 - fg[3])) / a,
    ];
  }
  function effectiveBackground(el) {
    let node = el;
    const layers = [];
    while (node && node !== document.documentElement) {
      const bg = getComputedStyle(node).backgroundColor;
      const parsed = parseRgb(bg);
      if (parsed && parsed[3] > 0.01) layers.push(parsed);
      node = node.parentElement;
    }
    if (layers.length === 0) return 'rgb(255, 255, 255)';
    let acc = [255, 255, 255, 1];
    for (let i = layers.length - 1; i >= 0; i -= 1) {
      const layer = layers[i];
      const out = composite(layer, acc);
      acc = [out[0], out[1], out[2], layer[3] + acc[3] * (1 - layer[3])];
    }
    const c = composite(acc, [255, 255, 255, 1]);
    return 'rgb(' + Math.round(c[0]) + ', ' + Math.round(c[1]) + ', ' + Math.round(c[2]) + ')';
  }
  function contrastRatio(fgCss, bgCss) {
    const fg = parseRgb(fgCss);
    const bg = parseRgb(bgCss);
    if (!fg || !bg) return 0;
    const fgRgb = composite(fg, [255, 255, 255, 1]);
    const bgRgb = bg[3] < 1 ? composite(bg, [255, 255, 255, 1]) : [bg[0], bg[1], bg[2]];
    const l1 = relLum(fgRgb);
    const l2 = relLum(bgRgb);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  function wcagRequired(fontSizePx, fontWeight) {
    const bold = fontWeight >= 700;
    const large = fontSizePx >= 24 || (fontSizePx >= 18.67 && bold);
    return large ? 3 : 4.5;
  }
`;

export async function measureChipAndTextContrast(page: Page): Promise<ContrastSample[]> {
  return page.evaluate(
    ({ chipClasses, body }) => {
      // eslint-disable-next-line no-eval
      eval(body);
      const mount =
        document.querySelector('section[aria-labelledby="dashboard-status-hero"]') ?? document.body;
      const host = document.createElement('div');
      host.setAttribute('data-p2c4-contrast-harness', '1');
      host.style.cssText = 'position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden';
      mount.appendChild(host);
      const samples = [];
      for (const cls of chipClasses) {
        const el = document.createElement('span');
        el.className = `${cls} sq-chip text-xs px-2 py-0.5 rounded-md`;
        el.textContent = 'Status';
        host.appendChild(el);
        const cs = getComputedStyle(el);
        const ratio = contrastRatio(cs.color, effectiveBackground(el));
        const fontSizePx = Number.parseFloat(cs.fontSize) || 12;
        const fontWeight = Number.parseInt(cs.fontWeight, 10) || 400;
        const required = wcagRequired(fontSizePx, fontWeight);
        samples.push({
          label: `chip:${cls}`,
          ratio,
          foreground: cs.color,
          background: effectiveBackground(el),
          fontSizePx,
          fontWeight,
          required,
          pass: ratio >= required,
        });
      }
      const muted = document.createElement('p');
      muted.className = 'text-xs text-muted-foreground';
      muted.textContent = 'Secondary label sample';
      host.appendChild(muted);
      const mcs = getComputedStyle(muted);
      const mRatio = contrastRatio(mcs.color, effectiveBackground(muted));
      const mSize = Number.parseFloat(mcs.fontSize) || 12;
      const mWeight = Number.parseInt(mcs.fontWeight, 10) || 400;
      const mReq = wcagRequired(mSize, mWeight);
      samples.push({
        label: 'text-muted-foreground',
        ratio: mRatio,
        foreground: mcs.color,
        background: effectiveBackground(muted),
        fontSizePx: mSize,
        fontWeight: mWeight,
        required: mReq,
        pass: mRatio >= mReq,
      });
      host.remove();
      return samples;
    },
    { chipClasses: [...P2C4_CHIP_CLASSES], body: CONTRAST_EVAL_BODY },
  );
}

export async function measureRenderedSqChips(
  page: Page,
  rootSelector: string,
  labelPrefix: string,
): Promise<ContrastSample[]> {
  const result = await page.evaluate(
    ({ rootSelector: root, labelPrefix: prefix, body }) => {
      // eslint-disable-next-line no-eval
      eval(body);
      const rootEl = document.querySelector(root);
      if (!rootEl) return { error: `missing root ${root}` };
      const chips = [...rootEl.querySelectorAll('.sq-chip, .sq-chip-interactive')];
      if (chips.length === 0) return { error: `no chips under ${root}` };
      return chips.slice(0, 12).map((el, i) => {
        const cs = getComputedStyle(el);
        const ratio = contrastRatio(cs.color, effectiveBackground(el));
        const fontSizePx = Number.parseFloat(cs.fontSize) || 12;
        const fontWeight = Number.parseInt(cs.fontWeight, 10) || 400;
        const required = wcagRequired(fontSizePx, fontWeight);
        return {
          label: `${prefix}[${i}]`,
          ratio,
          foreground: cs.color,
          background: effectiveBackground(el),
          fontSizePx,
          fontWeight,
          required,
          pass: ratio >= required,
        };
      });
    },
    { rootSelector, labelPrefix, body: CONTRAST_EVAL_BODY },
  );
  if (!Array.isArray(result)) {
    throw new Error(typeof result === 'object' && result && 'error' in result ? String((result as { error: string }).error) : 'chip measure failed');
  }
  return result;
}

export async function measureHeroEmphasisContrast(page: Page): Promise<ContrastSample> {
  const result = await page.evaluate((body) => {
    // eslint-disable-next-line no-eval
    eval(body);
    const el =
      document.querySelector('section[aria-labelledby="dashboard-status-hero"] p.text-sm.font-semibold') ??
      document.querySelector('section[aria-labelledby="dashboard-status-hero"] .sq-chip');
    if (!el) return null;
    const cs = getComputedStyle(el);
    const ratio = contrastRatio(cs.color, effectiveBackground(el));
    const fontSizePx = Number.parseFloat(cs.fontSize) || 14;
    const fontWeight = Number.parseInt(cs.fontWeight, 10) || 400;
    const required = wcagRequired(fontSizePx, fontWeight);
    return {
      label: 'hero-status-emphasis',
      ratio,
      foreground: cs.color,
      background: effectiveBackground(el),
      fontSizePx,
      fontWeight,
      required,
      pass: ratio >= required,
    };
  }, CONTRAST_EVAL_BODY);
  expect(result, 'hero emphasis text must be present for measurement').not.toBeNull();
  return result!;
}

export async function measureFocusContrast(page: Page): Promise<ContrastSample> {
  const refresh = page.getByRole('button', { name: /Refresh dashboard/i }).first();
  await expect(refresh, 'refresh control required for focus measurement').toBeVisible();
  await refresh.evaluate((el) => {
    (el as HTMLElement).focus({ focusVisible: true });
  });
  await expect(refresh, 'keyboard focus must land on refresh control').toBeFocused();
  const sample = await page.evaluate((body) => {
    // eslint-disable-next-line no-eval
    eval(body);
    function ringColorFromStyles(cs) {
      const outlineW = Number.parseFloat(cs.outlineWidth) || 0;
      if (outlineW >= 1 && cs.outlineStyle !== 'none') {
        return cs.outlineColor;
      }
      const shadow = cs.boxShadow;
      if (shadow && shadow !== 'none') {
        const probe = document.createElement('div');
        probe.style.boxShadow = shadow;
        document.body.appendChild(probe);
        const pcs = getComputedStyle(probe);
        const resolved = pcs.boxShadow;
        probe.remove();
        const rgba = resolved.match(/rgba?\\([^)]+\\)/);
        if (rgba) return rgba[0];
      }
      return null;
    }
    const el = document.activeElement;
    if (!el || el === document.body) return null;
    const cs = getComputedStyle(el);
    const outlineW = Number.parseFloat(cs.outlineWidth) || 0;
    const hasRing =
      (outlineW >= 1 && cs.outlineStyle !== 'none') || (cs.boxShadow !== 'none' && cs.boxShadow !== '');
    if (!hasRing) return null;
    const ringColor = ringColorFromStyles(cs);
    if (!ringColor) return null;
    const adjacentBg = effectiveBackground(el.parentElement ?? el);
    const ratio = contrastRatio(ringColor, adjacentBg);
    return {
      label: 'focus-refresh-button',
      ratio,
      foreground: String(ringColor),
      background: adjacentBg,
      fontSizePx: 0,
      fontWeight: 400,
      required: 3,
      pass: ratio >= 3,
    };
  }, CONTRAST_EVAL_BODY);
  expect(sample, 'focus ring contrast sample').not.toBeNull();
  return sample!;
}