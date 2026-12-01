import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium, defineConfig, devices } from '@playwright/test';

function resolveLocalChromium(): string | undefined {
  try {
    if (existsSync(chromium.executablePath())) {
      return undefined;
    }
  } catch {
    // Fallback to cache lookup
  }

  const cacheDir = join(homedir(), 'Library', 'Caches', 'ms-playwright');
  if (!existsSync(cacheDir)) return undefined;

  const headlessDirs = readdirSync(cacheDir)
    .filter((d) => d.startsWith('chromium_headless_shell-'))
    .sort()
    .reverse();

  for (const dir of headlessDirs) {
    const bin = join(cacheDir, dir, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell');
    if (existsSync(bin)) return bin;
  }

  const fullDirs = readdirSync(cacheDir)
    .filter((d) => d.startsWith('chromium-'))
    .sort()
    .reverse();

  for (const dir of fullDirs) {
    const bin = join(
      cacheDir,
      dir,
      'chrome-mac-arm64',
      'Google Chrome for Testing.app',
      'Contents',
      'MacOS',
      'Google Chrome for Testing'
    );
    if (existsSync(bin)) return bin;
  }

  return undefined;
}

const cachedExecutable = resolveLocalChromium();

export default defineConfig({
  testDir: './e2e',
  timeout: 120_000,
  expect: {
    timeout: 10_000,
  },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    launchOptions: cachedExecutable ? { executablePath: cachedExecutable } : undefined,
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
  webServer: {
    command: 'node scripts/serve-dist.mjs dist/java-interview-studio/browser 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 30_000,
  },
});
