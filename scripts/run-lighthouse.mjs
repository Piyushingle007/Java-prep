import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import lighthouse from 'lighthouse';
import desktopConfig from 'lighthouse/core/config/desktop-config.js';

const PORT = 4174;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const ROUTES = ['/', '/notes/30-hashmap-internals'];

function resolveFullChrome() {
  try {
    const def = chromium.executablePath();
    if (existsSync(def)) return def;
  } catch {
    // Fallback
  }
  const cacheDir = join(homedir(), 'Library', 'Caches', 'ms-playwright');
  if (existsSync(cacheDir)) {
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
  }
  return undefined;
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // Wait for server
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Server did not respond at ${url}`);
}

const serverProc = spawn('node', ['scripts/serve-dist.mjs', 'dist/java-interview-studio/browser', String(PORT)], {
  stdio: 'ignore',
});

let browser;
try {
  await waitForServer(BASE_URL);
  const debugPort = 9223;
  const executablePath = resolveFullChrome();
  browser = await chromium.launch({
    headless: true,
    executablePath,
    args: [`--remote-debugging-port=${debugPort}`, '--no-sandbox'],
  });

  const summary = [];
  for (const route of ROUTES) {
    const result = await lighthouse(
      `${BASE_URL}${route}`,
      {
        port: debugPort,
        output: 'json',
        onlyCategories: ['performance', 'accessibility', 'best-practices', 'seo'],
      },
      desktopConfig
    );

    const cats = result?.lhr?.categories ?? {};
    const entry = {
      route,
      performance: Math.round((cats['performance']?.score ?? 0) * 100),
      accessibility: Math.round((cats['accessibility']?.score ?? 0) * 100),
      bestPractices: Math.round((cats['best-practices']?.score ?? 0) * 100),
      seo: Math.round((cats['seo']?.score ?? 0) * 100),
    };
    summary.push(entry);
    console.log(
      `Lighthouse ${route}: Perf=${entry.performance}, A11y=${entry.accessibility}, BestPractices=${entry.bestPractices}, SEO=${entry.seo}`
    );
  }

  const failing = summary.filter((s) => s.performance < 90 || s.accessibility < 90);
  if (failing.length > 0) {
    console.error('Lighthouse score below 90 threshold:', failing);
    process.exitCode = 1;
  }
} finally {
  if (browser) await browser.close();
  serverProc.kill('SIGTERM');
}
