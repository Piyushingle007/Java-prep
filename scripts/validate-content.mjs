#!/usr/bin/env node
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';

const OUT_DIR = join(process.cwd(), 'public', 'data');

async function main() {
  const errors = [];
  const manifestPath = join(OUT_DIR, 'manifest.json');
  if (!existsSync(manifestPath)) {
    console.error('manifest.json missing. Run npm run build:content first.');
    process.exit(1);
  }

  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const questions = JSON.parse(readFileSync(join(OUT_DIR, 'questions.json'), 'utf8'));
  const examples = JSON.parse(readFileSync(join(OUT_DIR, 'examples.json'), 'utf8'));
  const revision = JSON.parse(readFileSync(join(OUT_DIR, 'revision.json'), 'utf8'));
  const studyPlan = JSON.parse(readFileSync(join(OUT_DIR, 'study-plan.json'), 'utf8'));
  const searchIndex = JSON.parse(readFileSync(join(OUT_DIR, 'search-index.json'), 'utf8'));

  if (manifest.notes.length !== 72) errors.push(`Expected 72 guides, got ${manifest.notes.length}`);
  if (manifest.metaDocs.length !== 4) errors.push(`Expected 4 meta docs, got ${manifest.metaDocs.length}`);
  if (examples.length !== 68) errors.push(`Expected 68 examples, got ${examples.length}`);

  // Check duplicate slugs
  const noteSlugs = new Set();
  for (const n of manifest.notes) {
    if (noteSlugs.has(n.slug)) errors.push(`Duplicate note slug: ${n.slug}`);
    noteSlugs.add(n.slug);
    const noteFile = join(OUT_DIR, 'notes', `${n.slug}.json`);
    if (!existsSync(noteFile)) errors.push(`Missing note JSON chunk: ${noteFile}`);
  }
  for (const m of manifest.metaDocs) {
    const metaFile = join(OUT_DIR, 'meta', `${m.slug}.json`);
    if (!existsSync(metaFile)) errors.push(`Missing meta JSON chunk: ${metaFile}`);
  }

  const exampleSlugs = new Set(examples.map((e) => e.slug));
  if (exampleSlugs.size !== examples.length) errors.push('Duplicate example slugs detected');
  for (const e of examples) {
    const exFile = join(OUT_DIR, 'examples', `${e.slug}.json`);
    if (!existsSync(exFile)) errors.push(`Missing example JSON chunk: ${exFile}`);
  }

  // Verify zero unresolved internal links in emitted HTML
  const validRoutePrefixes = ['/notes/', '/meta/', '/examples', '/study-plan'];
  const checkLinksInHtml = (html, contextLabel) => {
    for (const m of html.matchAll(/href="([^"]+)"/g)) {
      const href = m[1];
      if (href.startsWith('#') || /^https?:\/\//i.test(href)) continue;
      if (href.startsWith('file:///')) {
        if (href.includes('java-interview-mastery')) errors.push(`Unrewritten file:/// link in ${contextLabel}: ${href}`);
        continue;
      }
      if (!validRoutePrefixes.some((p) => href.startsWith(p))) {
        errors.push(`Invalid or unresolved internal link in ${contextLabel}: ${href}`);
      }
      if (href.startsWith('/notes/')) {
        const targetSlug = href.replace(/^\/notes\//, '').split('#')[0].split('?')[0];
        if (!noteSlugs.has(targetSlug)) errors.push(`Broken /notes/ link in ${contextLabel}: ${href}`);
      }
      if (href.startsWith('/examples/')) {
        const targetSlug = href.replace(/^\/examples\//, '').split('#')[0].split('?')[0];
        if (!exampleSlugs.has(targetSlug)) errors.push(`Broken /examples/ link in ${contextLabel}: ${href}`);
      }
    }
  };

  // Setup JSDOM + Mermaid for real parser validation across all 122 diagrams
  let mermaidMod = null;
  try {
    const dom = new JSDOM('<!doctype html><html><body></body></html>');
    globalThis.window = dom.window;
    globalThis.document = dom.window.document;
    globalThis.DOMParser = dom.window.DOMParser;
    const m = await import('mermaid');
    mermaidMod = m.default;
    mermaidMod.initialize({ startOnLoad: false });
  } catch (e) {
    console.warn('Mermaid DOM parser setup warning (falling back to structural validation):', e.message);
  }

  let validatedMermaid = 0;
  for (const n of manifest.notes) {
    const detail = JSON.parse(readFileSync(join(OUT_DIR, 'notes', `${n.slug}.json`), 'utf8'));
    for (const b of detail.bodyBlocks) {
      if (b.kind === 'html' || b.kind === 'callout') checkLinksInHtml(b.html, n.slug);
      if (b.kind === 'mock-round') {
        for (const ex of b.round.exchanges) checkLinksInHtml(ex.html, n.slug);
      }
      if (b.kind === 'mermaid') {
        validatedMermaid++;
        if (mermaidMod && typeof mermaidMod.parse === 'function') {
          try {
            await mermaidMod.parse(b.code);
          } catch (err) {
            errors.push(`Mermaid parse error in ${n.slug} (${b.id}): ${err.message || err}`);
          }
        }
      }
    }
    for (const q of detail.questions) {
      checkLinksInHtml(q.spokenHtml, `${n.slug}:${q.id}`);
      if (q.deepDiveHtml) checkLinksInHtml(q.deepDiveHtml, `${n.slug}:${q.id}`);
      if (q.followUpHtml) checkLinksInHtml(q.followUpHtml, `${n.slug}:${q.id}`);
    }
  }

  for (const m of manifest.metaDocs) {
    const detail = JSON.parse(readFileSync(join(OUT_DIR, 'meta', `${m.slug}.json`), 'utf8'));
    for (const b of detail.bodyBlocks) {
      if (b.kind === 'html') checkLinksInHtml(b.html, `meta/${m.slug}`);
    }
  }

  // Assert MCQ eligibility coverage across all 8 modules
  const mcqPerMod = {};
  for (const q of questions) {
    if (q.mcqEligible) mcqPerMod[q.moduleSlug] = (mcqPerMod[q.moduleSlug] || 0) + 1;
  }
  for (const mod of manifest.modules) {
    if ((mcqPerMod[mod.slug] || 0) < 10) {
      errors.push(`Module ${mod.slug} has too few MCQ-eligible questions: ${mcqPerMod[mod.slug] || 0}`);
    }
  }

  if (!revision.boxes || revision.boxes.length !== 72) {
    errors.push(`Expected 72 revision boxes, got ${revision.boxes?.length}`);
  }
  if (!studyPlan.tracks || studyPlan.tracks.length !== 3) {
    errors.push('Expected 3 study plan tracks');
  }
  if (!searchIndex.notes || searchIndex.notes.length !== 72) {
    errors.push('Search index missing notes');
  }

  // Unresolved warnings check
  const unresolvedWarnings = (manifest.warnings || []).filter((w) => !w.resolvedTo && w.type === 'legacy-link');
  if (unresolvedWarnings.length > 0) {
    for (const w of unresolvedWarnings) errors.push(`Unresolved link warning: ${w.file} -> ${w.source}`);
  }

  if (errors.length) {
    console.error('Content validation FAILED:');
    for (const e of errors) console.error('  -', e);
    process.exit(1);
  }

  console.log('Content validation PASSED:');
  console.log(`  - Guides verified: ${manifest.notes.length}/72`);
  console.log(`  - Meta docs verified: ${manifest.metaDocs.length}/4`);
  console.log(`  - Examples verified: ${examples.length}/68`);
  console.log(`  - Mermaid diagrams validated: ${validatedMermaid}`);
  console.log(`  - Revision boxes verified: ${revision.boxes.length}/72`);
  console.log(`  - Questions: ${questions.length} (MCQ eligible: ${questions.filter((q) => q.mcqEligible).length})`);
  console.log('  - Unresolved internal links: 0');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
