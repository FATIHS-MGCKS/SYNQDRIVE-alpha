import { defineConfig, devices } from '@playwright/test';

const mobileChromium = {
  ...devices['Pixel 5'],
  defaultBrowserType: 'chromium' as const,
};

const p2b5PlaywrightJsonReport = process.env.MASTER_DASHBOARD_P2B5_PLAYWRIGHT_JSON_REPORT;
/** SEAL-D (`USR_P3B4_SEAL_D_PLAYWRIGHT_JSON_REPORT`) supplies per-suite JSON; P2B5 may set its own path. */
const sealDPlaywrightJsonReport = process.env.USR_P3B4_SEAL_D_PLAYWRIGHT_JSON_REPORT;
const reporters: Parameters<typeof defineConfig>[0]['reporter'] = [
  ['list'],
  ['html', { open: 'never', outputFolder: 'playwright-report' }],
];
const playwrightJsonReport = p2b5PlaywrightJsonReport ?? sealDPlaywrightJsonReport;
if (playwrightJsonReport) {
  reporters.push(['json', { outputFile: playwrightJsonReport }]);
}

export default defineConfig({
  testDir: '.',
  testIgnore:
    process.env.USR_P3B4_SEAL_D_INCLUDE_NEGATIVE_HARNESS === '1'
      ? []
      : ['**/negative-harness-only/**'],
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: reporters,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    browserName: 'chromium',
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5173',
    cwd: '..',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'mobile-320',
      use: { ...mobileChromium, viewport: { width: 320, height: 568 } },
    },
    {
      name: 'mobile-360',
      use: { ...mobileChromium, viewport: { width: 360, height: 640 } },
    },
    {
      name: 'mobile-375',
      use: { ...mobileChromium, viewport: { width: 375, height: 812 } },
    },
    {
      name: 'mobile-390',
      use: { ...mobileChromium, viewport: { width: 390, height: 844 } },
    },
    {
      name: 'mobile-430',
      use: { ...mobileChromium, viewport: { width: 430, height: 932 } },
    },
    {
      name: 'tablet-1024',
      use: { ...mobileChromium, viewport: { width: 1024, height: 768 } },
    },
    {
      name: 'tablet-768',
      use: { ...mobileChromium, viewport: { width: 768, height: 1024 } },
    },
    {
      name: 'landscape-375',
      use: { ...mobileChromium, viewport: { width: 812, height: 375 } },
    },
    {
      name: 'desktop-1280',
      use: { viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'desktop-1440',
      use: { viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'desktop-1920',
      use: { viewport: { width: 1920, height: 1080 } },
    },
    {
      name: 'webkit-iphone-13',
      use: { ...devices['iPhone 13'] },
    },
  ],
});
