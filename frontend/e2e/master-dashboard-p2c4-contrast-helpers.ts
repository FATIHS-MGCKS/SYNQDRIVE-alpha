import type { Page } from '@playwright/test';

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
};

/** Install off-screen chip harness and return computed contrast samples (alpha composited). */
export async function measureChipAndTextContrast(
  page: Page,
  theme: 'light' | 'dark',
): Promise<ContrastSample[]> {
  return page.evaluate(({ chipClasses }) => {
      function resolveColor(css: string): string {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return css;
        ctx.fillStyle = '#000000';
        ctx.fillStyle = css;
        return ctx.fillStyle;
      }

      function parseRgb(css: string): [number, number, number, number] | null {
        const resolved = resolveColor(css);
        const hex = resolved.match(/^#([0-9a-f]{6})$/i);
        if (hex) {
          const raw = hex[1]!;
          return [
            Number.parseInt(raw.slice(0, 2), 16),
            Number.parseInt(raw.slice(2, 4), 16),
            Number.parseInt(raw.slice(4, 6), 16),
            1,
          ];
        }
        const m = resolved.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (!m) return null;
        return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] != null ? Number(m[4]) : 1];
      }

      function relLum([r, g, b]: [number, number, number]): number {
        const ch = [r, g, b].map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
      }

      function composite(fg: [number, number, number, number], bg: [number, number, number, number]): [number, number, number] {
        const a = fg[3] + bg[3] * (1 - fg[3]);
        if (a <= 0) return [0, 0, 0];
        return [
          (fg[0] * fg[3] + bg[0] * bg[3] * (1 - fg[3])) / a,
          (fg[1] * fg[3] + bg[1] * bg[3] * (1 - fg[3])) / a,
          (fg[2] * fg[3] + bg[2] * bg[3] * (1 - fg[3])) / a,
        ];
      }

      function contrastRatio(fgCss: string, bgCss: string): number {
        const fg = parseRgb(fgCss);
        const bg = parseRgb(bgCss);
        if (!fg || !bg) return 0;
        const fgRgb = composite(fg, [255, 255, 255, 1]);
        const bgRgb = bg[3] < 1 ? composite(bg, [255, 255, 255, 1]) : ([bg[0], bg[1], bg[2]] as [number, number, number]);
        const l1 = relLum(fgRgb);
        const l2 = relLum(bgRgb);
        const lighter = Math.max(l1, l2);
        const darker = Math.min(l1, l2);
        return (lighter + 0.05) / (darker + 0.05);
      }

      function effectiveBackground(el: Element): string {
        let node: Element | null = el;
        const layers: Array<[number, number, number, number]> = [];
        while (node && node !== document.documentElement) {
          const bg = getComputedStyle(node).backgroundColor;
          const parsed = parseRgb(bg);
          if (parsed && parsed[3] > 0.01) layers.push(parsed);
          node = node.parentElement;
        }
        if (layers.length === 0) return 'rgb(255, 255, 255)';
        let acc: [number, number, number, number] = [255, 255, 255, 1];
        for (let i = layers.length - 1; i >= 0; i -= 1) {
          const layer = layers[i]!;
          const out = composite(layer, acc);
          acc = [out[0], out[1], out[2], layer[3] + acc[3] * (1 - layer[3])];
        }
        const c = composite(acc, [255, 255, 255, 1]);
        return `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;
      }

      const mount =
        document.querySelector('section[aria-labelledby="dashboard-status-hero"]') ?? document.body;
      const host = document.createElement('div');
      host.setAttribute('data-p2c4-contrast-harness', '1');
      host.style.cssText = 'position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden';
      mount.appendChild(host);

      const samples: Array<{
        label: string;
        ratio: number;
        foreground: string;
        background: string;
        fontSizePx: number;
        required: number;
        pass: boolean;
      }> = [];

      for (const cls of chipClasses) {
        const el = document.createElement('span');
        el.className = `${cls} sq-chip text-xs px-2 py-0.5 rounded-md`;
        el.textContent = 'Status';
        host.appendChild(el);
        const cs = getComputedStyle(el);
        const ratio = contrastRatio(cs.color, effectiveBackground(el));
        samples.push({
          label: `chip:${cls}`,
          ratio,
          foreground: cs.color,
          background: effectiveBackground(el),
          fontSizePx: Number.parseFloat(cs.fontSize) || 12,
          required: 4.5,
          pass: ratio >= 4.5,
        });
      }

      const muted = document.createElement('p');
      muted.className = 'text-xs text-muted-foreground';
      muted.textContent = 'Secondary label sample';
      host.appendChild(muted);
      const mcs = getComputedStyle(muted);
      const mRatio = contrastRatio(mcs.color, effectiveBackground(muted));
      samples.push({
        label: 'text-muted-foreground',
        ratio: mRatio,
        foreground: mcs.color,
        background: effectiveBackground(muted),
        fontSizePx: Number.parseFloat(mcs.fontSize) || 12,
        required: 4.5,
        pass: mRatio >= 4.5,
      });

      host.remove();
      return samples;
    },
    { chipClasses: [...P2C4_CHIP_CLASSES] },
  );
}

export async function measureFocusContrast(page: Page): Promise<ContrastSample | null> {
  const refresh = page.getByRole('button', { name: /Refresh dashboard/i }).first();
  if (!(await refresh.isVisible().catch(() => false))) return null;
  await refresh.focus();
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return null;

    function parseRgb(css: string): [number, number, number, number] | null {
      const m = css.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) return null;
      return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] != null ? Number(m[4]) : 1];
    }
    function relLum([r, g, b]: [number, number, number]): number {
      const ch = [r, g, b].map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * ch[0]! + 0.7152 * ch[1]! + 0.0722 * ch[2]!;
    }
    function contrastRatio(fgCss: string, bgCss: string): number {
      const fg = parseRgb(fgCss);
      const bg = parseRgb(bgCss);
      if (!fg || !bg) return 0;
      const l1 = relLum([fg[0], fg[1], fg[2]]);
      const l2 = relLum([bg[0], bg[1], bg[2]]);
      const lighter = Math.max(l1, l2);
      const darker = Math.min(l1, l2);
      return (lighter + 0.05) / (darker + 0.05);
    }

    const cs = getComputedStyle(el);
    const outlineW = Number.parseFloat(cs.outlineWidth) || 0;
    const ring =
      outlineW >= 1
        ? cs.outlineColor
        : cs.boxShadow.includes('rgb') || cs.boxShadow.includes('#')
          ? cs.boxShadow
          : cs.borderColor;
    const bg = cs.backgroundColor;
    const ratio = contrastRatio(ring, bg);
    return {
      label: 'focus-refresh-button',
      ratio,
      foreground: String(ring),
      background: bg,
      fontSizePx: 0,
      required: 3,
      pass: ratio >= 3 && (outlineW >= 1 || cs.boxShadow !== 'none'),
    };
  });
}