import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

interface ManifestPayload {
  stats: {
    totalGuides: number;
    totalMeta: number;
    totalExamples: number;
  };
  modules: { slug: string; number: string }[];
  notes: { slug: string; title: string }[];
  metaDocs: { slug: string }[];
}

test.describe('Core Java Interview Studio E2E & Accessibility', () => {
  test('crawls all 72 notes, 8 modules, and 4 meta docs with zero runtime or math/diagram errors', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        errors.push(`console.error: ${msg.text()}`);
      }
    });

    await page.goto('/');
    const manifestRes = await page.request.get('/data/manifest.json');
    expect(manifestRes.ok()).toBe(true);
    const manifest = (await manifestRes.json()) as ManifestPayload;

    expect(manifest.stats.totalGuides).toBe(72);
    expect(manifest.stats.totalMeta).toBe(4);
    expect(manifest.stats.totalExamples).toBe(68);
    expect(manifest.modules.length).toBe(8);

    for (const mod of manifest.modules) {
      await page.goto(`/modules/${mod.slug}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow, `Overflow on module ${mod.slug}`).toBe(false);
    }

    for (const meta of manifest.metaDocs) {
      await page.goto(`/meta/${meta.slug}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('.prose-body').first()).toBeVisible();
    }

    for (const note of manifest.notes) {
      await page.goto(`/notes/${note.slug}`, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1.note-title')).toBeVisible();
      const katexErrors = await page.locator('.katex-error').count();
      expect(katexErrors, `KaTeX error in ${note.slug}`).toBe(0);
      const badLinks = await page.locator('a[href^="file:///"], a[href$=".md"]').count();
      expect(badLinks, `Unrewritten markdown/file link in ${note.slug}`).toBe(0);
    }

    expect(errors).toEqual([]);
  });

  test('verifies KaTeX, Mermaid pan/zoom, Puzzle reveal, and Q&A layers inside topic guides', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    // Note 30 has Mermaid diagrams + Q&A bank + puzzles
    await page.goto('/notes/30-hashmap-internals');
    await expect(page.locator('h1.note-title')).toContainText('30.');

    const mermaidHost = page.locator('.mermaid-defer-host').first();
    await mermaidHost.scrollIntoViewIfNeeded();
    const mermaidCard = page.locator('app-mermaid-diagram').first();
    await expect(mermaidCard.locator('svg').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Diagram preview unavailable')).toHaveCount(0);

    await mermaidCard.getByRole('button', { name: /Expand/i }).click();
    const zoomDialog = page.locator('dialog.mermaid-modal[open]');
    await expect(zoomDialog).toBeVisible();
    await zoomDialog.getByRole('button', { name: /Close/i }).click();
    await expect(zoomDialog).toHaveCount(0);

    // Check Q&A accordion
    await page.locator('.qa-defer-host').scrollIntoViewIfNeeded();
    const qaSection = page.locator('app-qa-bank');
    await qaSection.locator('.qa-card__trigger').first().click();
    await expect(qaSection.locator('.qa-card__answer').first()).toBeVisible();

    // Check Deep dive & Follow-up layer tabs in Note 01
    await page.goto('/notes/01-jvm-architecture-and-runtime');
    await page.locator('.qa-defer-host').scrollIntoViewIfNeeded();
    const n01Qa = page.locator('app-qa-bank');
    await n01Qa.getByRole('button', { name: /PermGen and Metaspace/i }).click();
    const deepTab = n01Qa.getByRole('tab', { name: 'Deep dive' }).first();
    await expect(deepTab).toBeVisible();
    await deepTab.click();
    await expect(deepTab).toHaveAttribute('aria-selected', 'true');

    // Check Math guide (Note 03) renders KaTeX spans cleanly
    await page.goto('/notes/03-jvm-memory-areas-and-object-layout');
    await expect(page.locator('.katex').first()).toBeVisible();
    expect(await page.locator('.katex-error').count()).toBe(0);

    // Check Puzzle bank reveal in guide 02
    await page.goto('/notes/02-classloading-and-linking');
    await page.locator('.puzzles-defer-host').scrollIntoViewIfNeeded();
    const puzzleSection = page.locator('app-puzzle-bank');
    const revealBtn = puzzleSection.getByRole('button', { name: /Reveal solution/i }).first();
    await revealBtn.click();
    await expect(puzzleSection.locator('.puzzle-card__solution').first()).toBeVisible();

    expect(errors).toEqual([]);
  });

  test('verifies search palette, URL filter persistence, completion/bookmarks, flashcards, quiz, examples, revision, and settings', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();

    // Search Palette via Cmd+K trigger button
    await page.locator('.search-trigger').click();
    const paletteInput = page.locator('input.palette-input');
    await expect(paletteInput).toBeFocused();
    await paletteInput.fill('HashMap');
    await expect(page.locator('.palette-hit').first()).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/notes\/30-hashmap-internals/);

    // Complete & Bookmark persistence across reload
    await page.getByRole('button', { name: 'Mark complete', exact: true }).click();
    await page.getByRole('button', { name: 'Bookmark', exact: true }).click();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Completed', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Bookmarked', exact: true })).toBeVisible();

    await page.goto('/bookmarks');
    await expect(page.locator('.bm-item__title')).toContainText('HashMap');

    // Module URL filter persistence across reload
    await page.goto('/modules/03-collections?difficulty=Advanced&sort=read-time');
    await expect(page.locator('select').first()).toHaveValue('Advanced');
    await page.reload();
    await expect(page).toHaveURL(/difficulty=Advanced/);
    await expect(page.locator('select').first()).toHaveValue('Advanced');

    // Study plan & Checklist persistence
    await page.goto('/study-plan');
    const firstDayCheckbox = page.locator('.day-checkbox').first();
    await firstDayCheckbox.check();
    await page.getByRole('tab', { name: /Concept checklist/i }).click();
    await expect(page.locator('.checklist-card').first()).toBeVisible();

    // Interview Flashcards: start, flip, rate Got it
    await page.goto('/interview');
    await page.getByRole('button', { name: '03 Collections', exact: true }).click();
    await page.getByRole('button', { name: /Start flashcard session/i }).click();
    await page.getByRole('button', { name: /Reveal 60-second spoken answer/i }).click();
    await page.getByRole('button', { name: /Got it \(3\)/i }).click();

    // Quiz Mode: 5-question flow & attempt persistence
    await page.goto('/quiz');
    await page.getByRole('button', { name: '5 questions' }).click();
    await page.getByRole('button', { name: /Start quiz/i }).click();
    for (let i = 0; i < 5; i++) {
      await page.locator('.quiz-option').first().click();
      await page.getByRole('button', { name: 'Check answer' }).click();
      const nextBtn = page.getByRole('button', {
        name: i === 4 ? 'Finish quiz' : 'Next question',
      });
      await nextBtn.click();
    }
    await expect(page.locator('h1')).toContainText('Quiz results');

    // Examples explorer: 68 items + direct detail viewer
    await page.goto('/examples');
    await expect(page.locator('.ex-count')).toContainText('68 shown');
    await page.locator('.ex-card__link').first().click();
    await expect(page.locator('.ex-detail__title')).toBeVisible();

    // Revision Mode
    await page.goto('/revision');
    await expect(page.locator('.rev-card').first()).toBeVisible();
    await page.getByRole('button', { name: /Compact bullets/i }).click();
    await expect(page.getByRole('button', { name: /Compact bullets on/i })).toBeVisible();

    // Settings persistence (Dark mode + Staff Indigo accent)
    await page.goto('/settings');
    await page.getByRole('button', { name: 'Dark' }).click();
    await page.getByRole('button', { name: 'Staff Indigo' }).click();
    await page.reload();
    expect(await page.evaluate(() => document.documentElement.dataset['mode'])).toBe('dark');
    expect(await page.evaluate(() => document.documentElement.dataset['theme'])).toBe('indigo');

    // Custom 60-30-10 hex theme builder: manual hex input + save + persistence + delete
    await page.locator('#custom-theme-name').fill('Nordic Dusk');
    await page.locator('#hex-primary-input').fill('#141920');
    await page.locator('#hex-secondary-input').fill('#1d2633');
    await page.locator('#hex-accent-input').fill('#38bdf8');
    await page.getByRole('button', { name: /Save theme/i }).click();

    await expect(page.locator('.saved-theme-item')).toContainText('Nordic Dusk');
    expect(await page.evaluate(() => document.documentElement.dataset['theme'])).toBe('custom');
    expect(
      await page.evaluate(() => document.documentElement.style.getPropertyValue('--color-paper'))
    ).toBe('#141920');
    expect(
      await page.evaluate(() => document.documentElement.style.getPropertyValue('--color-accent'))
    ).toBe('#38bdf8');

    await page.reload();
    await expect(page.locator('.saved-theme-item')).toContainText('Nordic Dusk');
    expect(await page.evaluate(() => document.documentElement.dataset['theme'])).toBe('custom');

    await page.getByRole('button', { name: 'Delete theme Nordic Dusk' }).click();
    await expect(page.locator('.saved-theme-item')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.dataset['theme'])).toBe('indigo');
  });

  test('passes mobile viewport checks with zero horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const routes = [
      '/',
      '/modules/01-jvm-internals',
      '/notes/30-hashmap-internals',
      '/study-plan',
      '/interview',
      '/quiz',
      '/revision',
      '/examples',
      '/bookmarks',
      '/settings',
    ];

    for (const r of routes) {
      await page.goto(r);
      await expect(page.locator('h1').first()).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(overflow, `Horizontal overflow at 390px on ${r}`).toBe(false);
    }

    // Drawer open & close on mobile
    await page.goto('/');
    await page.getByRole('button', { name: 'Open study navigation' }).click();
    await expect(page.locator('.app-sidebar--open')).toBeVisible();
    await page.getByRole('button', { name: 'Close navigation drawer' }).click();
    await expect(page.locator('.app-sidebar--open')).toHaveCount(0);
  });

  test('passes @axe-core/playwright with zero serious or critical violations across light and dark modes', async ({
    page,
  }) => {
    const routes = [
      '/',
      '/modules/03-collections',
      '/notes/30-hashmap-internals',
      '/study-plan',
      '/interview',
      '/quiz',
      '/revision',
      '/examples',
      '/bookmarks',
      '/settings',
    ];

    for (const mode of ['light', 'dark'] as const) {
      await page.goto('/settings');
      await page.getByRole('button', { name: mode === 'light' ? 'Light' : 'Dark' }).click();

      for (const r of routes) {
        await page.goto(r);
        await expect(page.locator('h1').first()).toBeVisible();
        const scan = await new AxeBuilder({ page }).analyze();
        const severe = scan.violations.filter(
          (v) => v.impact === 'serious' || v.impact === 'critical'
        );
        expect(
          severe,
          `Axe severe violations on ${r} (${mode}): ${JSON.stringify(severe, null, 2)}`
        ).toEqual([]);
      }
    }
  });
});
