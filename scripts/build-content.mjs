#!/usr/bin/env node
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, basename, relative, dirname } from 'node:path';
import { createHighlighter } from 'shiki';
import {
  MODULES_CONFIG,
  classifyCalloutHeading,
  escapeHtml,
  extractMetadata,
  normalizeMermaidCode,
  parseFrontmatter,
  parseInterviewQuestionsFromSection,
  parseMockRounds,
  parsePuzzlesFromSection,
  parseRevisionBox,
  renderMarkdownWithMathAndLinks,
  resolveInternalLink,
  slugifyHeading,
  splitBlocksWithMermaidAndCode,
  splitTopLevelSections,
  stripMarkdownFormatting,
  validateMermaidSyntaxBasic,
} from './content-parser.mjs';

const ROOT = process.cwd();
const CORPUS_DIR = join(ROOT, 'java-interview-mastery');
const OUT_DIR = join(ROOT, 'public', 'data');

function walkFiles(dir, extFilter) {
  if (!existsSync(dir)) return [];
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, extFilter));
    } else if (!extFilter || extFilter(entry.name)) {
      results.push(full);
    }
  }
  return results.sort();
}

function countWords(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function cleanTocText(text) {
  return String(text || '')
    .replace(/\$([^$]+)\$/g, (_, expr) =>
      expr
        .replace(/\\times/g, 'x')
        .replace(/\\to/g, '->')
        .replace(/\\log/g, 'log')
        .replace(/\\/g, '')
    )
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function expandFileNumbers(raw, notesByNumber) {
  const slugs = new Set();
  const s = String(raw || '');
  for (const m of s.matchAll(/(\d{2})\s*[–-]\s*(\d{2})/g)) {
    const start = Number(m[1]);
    const end = Number(m[2]);
    for (let n = start; n <= end; n++) {
      const note = notesByNumber.get(n);
      if (note) slugs.add(note.slug);
    }
  }
  const stripped = s.replace(/\d{2}\s*[–-]\s*\d{2}/g, '');
  for (const m of stripped.matchAll(/\b(\d{2})\b/g)) {
    const note = notesByNumber.get(Number(m[1]));
    if (note) slugs.add(note.slug);
  }
  return [...slugs];
}

function parseExamples(highlighter, notesByNumber, notesBySlug) {
  const examplesDir = join(CORPUS_DIR, 'examples');
  const readmePath = join(examplesDir, 'README.md');
  const readmeRaw = existsSync(readmePath) ? readFileSync(readmePath, 'utf8') : '';

  // Map README rows by filename -> { topicSlug, compileCmd, runCmd, expectedOutputSummary }
  const readmeMetaByFile = new Map();
  let currentModSlug = null;
  for (const line of readmeRaw.split('\n')) {
    const modH = /^###\s+Module\s+(\d{2}):/i.exec(line);
    if (modH) {
      const mod = MODULES_CONFIG.find((m) => m.number === modH[1]);
      currentModSlug = mod ? mod.slug : null;
      continue;
    }
    if (!line.startsWith('|') || /^\|[\s:-]+\|/.test(line) || /^\| Example Path/i.test(line)) continue;
    const cols = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.trim());
    if (cols.length < 4) continue;
    const rawPath = cols[0].replace(/`/g, '').trim();
    const fileName = basename(rawPath);
    const guideLinkMatch = /\(([^)]+\.md)\)/.exec(cols[1]);
    const guideFile = guideLinkMatch ? basename(guideLinkMatch[1], '.md') : null;
    const cmds = cols[2].replace(/`/g, '').split(/<br\s*\/?>|\n/i).map((c) => c.trim()).filter(Boolean);
    const expectedOutputSummary = stripMarkdownFormatting(cols[3]);

    readmeMetaByFile.set(fileName, {
      moduleSlug: currentModSlug,
      guideSlug: guideFile && notesBySlug.has(guideFile) ? guideFile : null,
      compileCmd: cmds[0] || '',
      runCmd: cmds[1] || '',
      expectedOutputSummary,
    });
  }

  const javaFiles = walkFiles(examplesDir, (n) => n.endsWith('.java'));
  const examples = [];
  for (const fullPath of javaFiles) {
    const relFromCorpus = relative(CORPUS_DIR, fullPath).replace(/\\/g, '/'); // examples/01-.../Demo.java
    const parts = relFromCorpus.split('/');
    const modDir = parts[1] || '01-jvm-internals';
    const modConfig = MODULES_CONFIG.find((m) => m.slug === modDir) || MODULES_CONFIG[0];
    const fileName = basename(fullPath);
    const code = readFileSync(fullPath, 'utf8').replace(/\r\n?/g, '\n');
    const pkgMatch = /^\s*package\s+([\w.]+)\s*;/m.exec(code);
    const clsMatch = /\bpublic\s+(?:final\s+|abstract\s+|sealed\s+)?(?:class|interface|enum|record)\s+([A-Za-z0-9_]+)/.exec(code)
      || /\b(?:class|interface|enum|record)\s+([A-Za-z0-9_]+)/.exec(code);
    const packageName = pkgMatch ? pkgMatch[1] : 'com.interview.mastery';
    const className = clsMatch ? clsMatch[1] : fileName.replace(/\.java$/, '');
    const meta = readmeMetaByFile.get(fileName);

    const slug = relFromCorpus
      .replace(/^examples\//, '')
      .replace(/\.java$/, '')
      .replace(/[^a-zA-Z0-9/_-]+/g, '-')
      .replace(/\//g, '--')
      .toLowerCase();

    const dirRel = dirname(relFromCorpus);
    const defaultCompile =
      modConfig.number === '01' && fileName === 'FFMAndUnsafeDemo.java'
        ? `javac --release 25 -d bin ${dirRel}/*.java`
        : `javac --release 21 -d bin ${dirRel}/*.java`;
    const compileCmd =
      meta?.compileCmd && !meta.compileCmd.includes('...') ? meta.compileCmd : defaultCompile;
    const runCmd =
      meta?.runCmd && !meta.runCmd.includes('...')
        ? meta.runCmd
        : `java -cp bin ${packageName}.${className}`;

    // Resolve parent noteSlug: README link -> sibling file in same folder -> module fallback
    let noteSlug = meta?.guideSlug || null;
    if (!noteSlug) {
      // SamplePlugin.java shares classloading folder with ClassLoaderHierarchyDemo.java -> 02-classloading-and-linking
      const sibling = examples.find((e) => dirname(e.relativePath) === dirRel && e.noteSlug);
      if (sibling) noteSlug = sibling.noteSlug;
      else if (fileName === 'SamplePlugin.java') noteSlug = notesByNumber.get(2)?.slug || null;
    }
    const noteObj = noteSlug ? notesBySlug.get(noteSlug) : null;

    const highlightedHtml = highlighter.codeToHtml(code, {
      lang: 'java',
      themes: { light: 'github-light-high-contrast', dark: 'github-dark-high-contrast' },
      defaultColor: false,
    });

    examples.push({
      id: slug,
      slug,
      fileName,
      relativePath: relFromCorpus,
      packageName,
      className,
      moduleSlug: modConfig.slug,
      moduleNumber: modConfig.number,
      moduleTitle: modConfig.title,
      noteSlug: noteObj ? noteObj.slug : null,
      noteTitle: noteObj ? noteObj.title : null,
      compileCmd,
      runCmd,
      expectedOutputSummary:
        meta?.expectedOutputSummary ||
        `Runnable ${modConfig.shortTitle} demonstration class (${packageName}.${className}).`,
      code,
      highlightedHtml,
      lineCount: code.split('\n').length,
    });
  }

  return examples;
}

function parseStudyPlanAndChecklist(notesByNumber, notesBySlug, linkContext) {
  const planPath = join(CORPUS_DIR, '00-meta', '00-STUDY-PLAN.md');
  const checkPath = join(CORPUS_DIR, '00-meta', '00-COVERAGE-CHECKLIST.md');
  const planRaw = existsSync(planPath) ? readFileSync(planPath, 'utf8').replace(/\r\n?/g, '\n') : '';
  const checkRaw = existsSync(checkPath) ? readFileSync(checkPath, 'utf8').replace(/\r\n?/g, '\n') : '';

  const depMatch = /##\s+1\.\s+Concept Dependency Graph[\s\S]*?```[^\n]*\n([\s\S]*?)\n```/i.exec(planRaw);
  const dependencyAscii = depMatch ? depMatch[1].trim() : '';

  const foundationPaths = [];
  const fpSec = /###\s+Critical Foundation Paths\s*\n([\s\S]*?)(?=\n---|\n##\s+2\.)/i.exec(planRaw);
  if (fpSec) {
    for (const m of fpSec[1].matchAll(/^\d+\.\s+\*\*([^*]+)\*\*:\s*\n?\s*-\s*([^\n]+)/gm)) {
      foundationPaths.push({ title: m[1].trim(), summary: stripMarkdownFormatting(m[2]) });
    }
  }

  const interviewRounds = [];
  const roundSec = /##\s+2\.\s+Interview Round Mapping([\s\S]*?)(?=\n##\s+3\.)/i.exec(planRaw);
  if (roundSec) {
    for (const line of roundSec[1].split('\n')) {
      if (!line.startsWith('|') || /^\|[\s:-]+\|/.test(line) || /^\| Interview Round/i.test(line)) continue;
      const cols = line.split('|').slice(1, -1).map((c) => c.trim());
      if (cols.length < 3) continue;
      const guides = [];
      for (const lm of cols[2].matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
        const res = resolveInternalLink(lm[2], '00-meta/00-STUDY-PLAN.md', linkContext);
        const slug = res.resolved ? res.resolved.replace(/^\/notes\//, '').split('#')[0] : '';
        if (slug && notesBySlug.has(slug)) {
          guides.push({ slug, label: notesBySlug.get(slug).title });
        }
      }
      interviewRounds.push({
        round: stripMarkdownFormatting(cols[0]),
        objective: stripMarkdownFormatting(cols[1]),
        guides,
      });
    }
  }

  // Track A: 60-Day
  const trackADays = [];
  const trackASec = /###\s+Track A:[\s\S]*?(?=###\s+Track B:)/i.exec(planRaw)?.[0] || '';
  let currentGroup = 'Foundations';
  for (const line of trackASec.split('\n')) {
    const wk = /^-\s+\*\*([^*]+)\*\*:\s*$/.exec(line.trim());
    if (wk) {
      currentGroup = wk[1].trim();
      continue;
    }
    const dayM = /^\s*-\s+Days?\s+([\d–-]+):\s+Files\s+([\d,–\s-]+)\s+\(([^)]+)\)/i.exec(line);
    if (dayM) {
      const slugs = expandFileNumbers(dayM[2], notesByNumber);
      trackADays.push({
        id: `track-a-${trackADays.length + 1}`,
        label: `Days ${dayM[1]}`,
        title: dayM[3].trim(),
        summary: `Files ${dayM[2].trim()}`,
        groupTitle: currentGroup,
        guideSlugs: slugs,
      });
    }
  }

  // Track B: 30-Day
  const trackBDays = [];
  const trackBSec = /###\s+Track B:[\s\S]*?(?=###\s+Track C:)/i.exec(planRaw)?.[0] || '';
  for (const line of trackBSec.split('\n')) {
    if (!line.startsWith('|') || /^\|[\s:-]+\|/.test(line) || /^\| Day/i.test(line)) continue;
    const cols = line.split('|').slice(1, -1).map((c) => c.trim());
    if (cols.length < 3) continue;
    const slugs = expandFileNumbers(cols[2], notesByNumber);
    trackBDays.push({
      id: `track-b-${trackBDays.length + 1}`,
      label: stripMarkdownFormatting(cols[0]),
      title: stripMarkdownFormatting(cols[1]),
      summary: stripMarkdownFormatting(cols[2]),
      groupTitle: '30-Day Senior Targeted Schedule',
      guideSlugs: slugs,
    });
  }

  // Track C: 14-Day
  const trackCDays = [];
  const trackCSec = /###\s+Track C:[\s\S]*?(?=\n##\s+4\.)/i.exec(planRaw)?.[0] || '';
  for (const line of trackCSec.split('\n')) {
    const m = /^-\s+\*\*Day\s+(\d+):\s+([^*]+)\*\*\s*→\s*([^\n]+)/i.exec(line.trim());
    if (m) {
      const slugs = expandFileNumbers(m[3], notesByNumber);
      trackCDays.push({
        id: `track-c-${trackCDays.length + 1}`,
        label: `Day ${m[1]}`,
        title: m[2].trim(),
        summary: stripMarkdownFormatting(m[3]),
        groupTitle: '14-Day Crash Cram',
        guideSlugs: slugs,
      });
    }
  }

  // Coverage Checklist (700+ items grouped by guide)
  const checklistByGuide = [];
  let activeGuide = null;
  for (const line of checkRaw.split('\n')) {
    const h3 = /^###\s+(\d{2})\.\s+(.+)$/.exec(line.trim());
    if (h3) {
      const num = Number(h3[1]);
      const note = notesByNumber.get(num);
      activeGuide = {
        guideSlug: note ? note.slug : `${h3[1]}-unknown`,
        guideTitle: note ? note.title : h3[2].trim(),
        moduleNumber: note ? note.moduleNumber : '01',
        items: [],
      };
      checklistByGuide.push(activeGuide);
      continue;
    }
    const itemM = /^-\s+\[[ xX]\]\s+(.+)$/.exec(line.trim());
    if (itemM && activeGuide) {
      activeGuide.items.push({
        id: `${activeGuide.guideSlug}-chk-${activeGuide.items.length + 1}`,
        text: itemM[1].trim(),
      });
    }
  }

  return {
    dependencyAscii,
    foundationPaths,
    interviewRounds,
    tracks: [
      {
        id: 'track-a',
        name: 'Track A: 60-Day Deep Mastery',
        subtitle: 'Architect & Staff Engineer track covering all 72 guides and runnable proofs.',
        durationDays: 70,
        days: trackADays,
      },
      {
        id: 'track-b',
        name: 'Track B: 30-Day Targeted Prep',
        subtitle: 'High-frequency concurrency, internals, collections, and machine-coding drills.',
        durationDays: 30,
        days: trackBDays,
      },
      {
        id: 'track-c',
        name: 'Track C: 14-Day Crash Cram',
        subtitle: 'High-yield rapid preparation for imminent senior technical loops.',
        durationDays: 14,
        days: trackCDays,
      },
    ],
    checklistByGuide,
  };
}

async function main() {
  const startMs = Date.now();
  const highlighter = await createHighlighter({
    themes: ['github-light-high-contrast', 'github-dark-high-contrast'],
    langs: ['java', 'bash', 'shell', 'json', 'yaml', 'xml', 'sql', 'text', 'properties'],
  });

  const highlightCode = (code, lang) => {
    const safeLang = highlighter.getLoadedLanguages().includes(lang) ? lang : 'text';
    return highlighter.codeToHtml(code, {
      lang: safeLang,
      themes: { light: 'github-light-high-contrast', dark: 'github-dark-high-contrast' },
      defaultColor: false,
    });
  };

  // Discover all topic guides & meta docs first for link resolution
  const notesRaw = [];
  const notesBySlug = new Map();
  const notesByNumber = new Map();

  for (const modConfig of MODULES_CONFIG) {
    const modDir = join(CORPUS_DIR, modConfig.slug);
    if (!existsSync(modDir)) continue;
    const files = readdirSync(modDir).filter((f) => f.endsWith('.md')).sort();
    for (const file of files) {
      const fullPath = join(modDir, file);
      const raw = readFileSync(fullPath, 'utf8');
      const { frontmatter, body } = parseFrontmatter(raw);
      const metaFields = extractMetadata(body, file, modConfig, frontmatter);
      const slug = file.replace(/\.md$/, '');
      const rel = `${modConfig.slug}/${file}`;
      const record = {
        fullPath,
        rel,
        file,
        slug,
        modConfig,
        raw,
        body,
        frontmatter,
        metaFields,
      };
      notesRaw.push(record);
      notesBySlug.set(slug, { ...metaFields, slug, moduleSlug: modConfig.slug, moduleNumber: modConfig.number, moduleTitle: modConfig.title });
      if (metaFields.number > 0) notesByNumber.set(metaFields.number, { ...metaFields, slug });
    }
  }

  notesRaw.sort((a, b) => a.metaFields.number - b.metaFields.number || a.slug.localeCompare(b.slug));

  const metaDir = join(CORPUS_DIR, '00-meta');
  const metaFiles = existsSync(metaDir) ? readdirSync(metaDir).filter((f) => f.endsWith('.md')).sort() : [];
  const metaByFilename = new Map();
  const metaRaw = [];
  for (const file of metaFiles) {
    const fullPath = join(metaDir, file);
    const raw = readFileSync(fullPath, 'utf8');
    const { body } = parseFrontmatter(raw);
    const titleM = /^#\s+(.+)$/m.exec(body);
    const title = titleM ? titleM[1].trim() : file.replace(/\.md$/, '');
    const slug = file.replace(/\.md$/, '').toLowerCase();
    const rec = { fullPath, file, slug, title, body, rel: `00-meta/${file}` };
    metaRaw.push(rec);
    metaByFilename.set(file, rec);
  }

  // Build Examples first so note bodies can link to exact example slugs
  const examples = parseExamples(highlighter, notesByNumber, notesBySlug);
  const examplesByPath = new Map(examples.map((e) => [e.relativePath, e]));
  const examplesByName = new Map(examples.map((e) => [e.fileName, e]));

  const linkContext = {
    notesBySlug,
    notesByNumber,
    metaByFilename,
    examplesByPath,
    examplesByName,
  };

  // Output directories
  rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(join(OUT_DIR, 'notes'), { recursive: true });
  mkdirSync(join(OUT_DIR, 'meta'), { recursive: true });

  const allWarnings = [];
  const allQuestions = [];
  const allRevisionBoxes = [];
  const searchNotes = [];
  const searchQuestions = [];
  const noteMetas = [];
  const tagCounts = new Map();
  let totalPuzzles = 0;
  let totalMermaid = 0;
  let totalWords = 0;

  let file72CheatSheets = [];
  let file72TopGotchasHtml = '';
  let file72TopGotchasItems = [];

  for (let i = 0; i < notesRaw.length; i++) {
    const rec = notesRaw[i];
    const prevSlug = i > 0 ? notesRaw[i - 1].slug : null;
    const nextSlug = i < notesRaw.length - 1 ? notesRaw[i + 1].slug : null;
    const { slug, modConfig, body, rel, metaFields } = rec;

    const wordCount = countWords(body);
    totalWords += wordCount;

    const sections = splitTopLevelSections(body);
    const bodyBlocks = [];
    const toc = [];
    const noteQuestions = [];
    const notePuzzles = [];
    let noteRevisionBox = null;
    const relatedLinks = [];
    let firstSnippet = '';

    // Track linked examples
    const noteExampleIds = new Set(
      examples.filter((ex) => ex.noteSlug === slug).map((ex) => ex.id)
    );
    for (const m of body.matchAll(/([A-Za-z0-9_]+\.java)/g)) {
      const ex = examplesByName.get(m[1]);
      if (ex) noteExampleIds.add(ex.id);
    }

    const pushSegmentsFromMarkdown = (mdSegment, idPrefix, targetBlocks) => {
      const segments = splitBlocksWithMermaidAndCode(mdSegment, idPrefix);
      for (const seg of segments) {
        if (seg.kind === 'markdown') {
          const { html, warnings } = renderMarkdownWithMathAndLinks(seg.markdown, {
            sourceFileRel: rel,
            linkContext,
            highlightCode,
          });
          allWarnings.push(...warnings);
          if (!firstSnippet) {
            const plain = stripMarkdownFormatting(seg.markdown);
            if (plain.length > 40) firstSnippet = plain.slice(0, 220);
          }
          targetBlocks.push({ kind: 'html', html });
        } else if (seg.kind === 'mermaid') {
          totalMermaid++;
          const norm = normalizeMermaidCode(seg.code);
          const check = validateMermaidSyntaxBasic(norm.code);
          if (!check.valid) {
            allWarnings.push({
              type: 'mermaid-syntax',
              file: rel,
              source: seg.id,
              detail: check.error,
            });
          } else if (norm.normalized) {
            allWarnings.push({
              type: 'mermaid-syntax',
              file: rel,
              source: seg.id,
              resolvedTo: seg.id,
              detail: 'Auto-normalized Mermaid v12 syntax (quoted parens in edge labels, escaped ; or \\")',
            });
          }
          targetBlocks.push({ kind: 'mermaid', id: seg.id, title: null, code: norm.code });
        } else if (seg.kind === 'code') {
          const html = highlightCode(seg.code, seg.lang);
          targetBlocks.push({
            kind: 'code',
            id: seg.id,
            lang: seg.lang,
            filename: null,
            code: seg.code,
            html,
            lineCount: seg.code.split('\n').length,
          });
        }
      }
    };

    const isFile70 = slug.startsWith('70-');
    const isFile71 = slug.startsWith('71-');
    const isFile72 = slug.startsWith('72-');
    const isFile69 = slug.startsWith('69-');

    for (let sIdx = 0; sIdx < sections.length; sIdx++) {
      const sec = sections[sIdx];
      const heading = sec.heading;
      if (!heading) {
        // Leading intro block: strip the `# Title` and leading ```text metadata fence if present
        const cleanedLead = sec.markdown
          .replace(/^#\s+[^\n]+\n*/m, '')
          .replace(/^\s*```text\n[\s\S]*?\n```\s*/m, '')
          .replace(/^---\s*$/gm, '')
          .trim();
        if (cleanedLead) {
          pushSegmentsFromMarkdown(cleanedLead, `${slug}-lead`, bodyBlocks);
        }
        continue;
      }

      // Skip Section 1 Metadata Block (shown in Note Header)
      if (/^1\.\s*(?:Title and )?Metadata/i.test(heading)) {
        continue;
      }

      const cleanHeadingText = heading.replace(/^\d+\.\s*/, '');
      const headingId = slugifyHeading(heading) || `sec-${sIdx}`;

      // Prerequisites and Links
      if (/Prerequisites and Links/i.test(heading)) {
        for (const lm of sec.markdown.matchAll(/\[([^\]]+)\]\(([^)]+)\)(?:\s*[—-]\s*([^\n]+))?/g)) {
          const res = resolveInternalLink(lm[2], rel, linkContext);
          if (res.warning) allWarnings.push(res.warning);
          if (res.resolved && res.resolved.startsWith('/')) {
            const targetSlug = res.resolved.replace(/^\/(?:notes|meta|examples)\//, '').split('#')[0].split('?')[0];
            const targetNote = notesBySlug.get(targetSlug);
            relatedLinks.push({
              slug: targetSlug,
              route: res.resolved,
              title: targetNote ? targetNote.title : stripMarkdownFormatting(lm[1]),
              description: lm[3] ? stripMarkdownFormatting(lm[3]) : targetNote?.topic || '',
              kind: res.resolved.startsWith('/examples') ? 'example' : res.resolved.startsWith('/meta') ? 'meta' : 'note',
            });
          }
        }
        continue;
      }

      // Mock Rounds in File 71
      if (isFile71 && /^Mock Round\s+\d+:/i.test(heading)) {
        const rounds = parseMockRounds([sec], slug);
        if (rounds.length) {
          const r = rounds[0];
          toc.push({ id: headingId, text: heading, level: 2 });
          const renderedExchanges = r.exchanges.map((ex) => {
            const res = renderMarkdownWithMathAndLinks(ex.rawMd, { sourceFileRel: rel, linkContext, highlightCode });
            allWarnings.push(...res.warnings);
            return { role: ex.role, html: res.html };
          });
          bodyBlocks.push({
            kind: 'mock-round',
            round: {
              roundNumber: r.roundNumber,
              title: r.title,
              exchanges: renderedExchanges,
              rubricScore: r.rubricScore,
            },
          });
          continue;
        }
      }

      // Rapid-Fire 300 in File 70
      const rfModM = /^Module\s+(\d{2}):/i.exec(heading);
      if (isFile70 && rfModM) {
        const parsed = parseInterviewQuestionsFromSection(sec.markdown, {
          noteSlug: slug,
          noteTitle: metaFields.title,
          noteNumber: metaFields.number,
          moduleSlug: modConfig.slug,
          moduleNumber: modConfig.number,
          moduleTitle: modConfig.title,
          difficultyTier: metaFields.difficultyTier,
          isBehavioral: false,
          isRapidFire: true,
          rapidFireModuleNumber: rfModM[1],
        });
        for (const q of parsed) {
          const spokenRes = renderMarkdownWithMathAndLinks(q.spokenRaw, { sourceFileRel: rel, linkContext, highlightCode });
          allWarnings.push(...spokenRes.warnings);
          const item = {
            id: q.id,
            index: q.index,
            source: q.source,
            noteSlug: q.noteSlug,
            noteTitle: q.noteTitle,
            noteNumber: q.noteNumber,
            moduleSlug: q.moduleSlug,
            moduleNumber: q.moduleNumber,
            moduleTitle: q.moduleTitle,
            tier: q.tier,
            difficultyTier: q.difficultyTier,
            question: q.question,
            spokenHtml: spokenRes.html,
            spokenText: q.spokenText,
            deepDiveHtml: null,
            followUpHtml: null,
            mcqEligible: q.mcqEligible,
          };
          noteQuestions.push(item);
          allQuestions.push(item);
        }
        toc.push({ id: headingId, text: heading, level: 2 });
        pushSegmentsFromMarkdown(`## ${heading}\n\n${sec.markdown}`, `${slug}-sec-${sIdx}`, bodyBlocks);
        continue;
      }

      // Behavioral STAR Scenarios in File 69
      if (isFile69 && /Master Behavioral Responses/i.test(heading)) {
        const parsed = parseInterviewQuestionsFromSection(sec.markdown, {
          noteSlug: slug,
          noteTitle: metaFields.title,
          noteNumber: metaFields.number,
          moduleSlug: modConfig.slug,
          moduleNumber: modConfig.number,
          moduleTitle: modConfig.title,
          difficultyTier: metaFields.difficultyTier,
          isBehavioral: true,
          isRapidFire: false,
        });
        for (const q of parsed) {
          const spokenRes = renderMarkdownWithMathAndLinks(q.spokenRaw, { sourceFileRel: rel, linkContext, highlightCode });
          allWarnings.push(...spokenRes.warnings);
          const item = {
            id: q.id,
            index: q.index,
            source: 'behavioral',
            noteSlug: q.noteSlug,
            noteTitle: q.noteTitle,
            noteNumber: q.noteNumber,
            moduleSlug: q.moduleSlug,
            moduleNumber: q.moduleNumber,
            moduleTitle: q.moduleTitle,
            tier: 'senior-staff',
            difficultyTier: q.difficultyTier,
            question: q.question,
            spokenHtml: spokenRes.html,
            spokenText: q.spokenText,
            deepDiveHtml: null,
            followUpHtml: null,
            mcqEligible: false,
          };
          noteQuestions.push(item);
          allQuestions.push(item);
        }
        toc.push({ id: headingId, text: heading, level: 2 });
        pushSegmentsFromMarkdown(`## ${heading}\n\n${sec.markdown}`, `${slug}-sec-${sIdx}`, bodyBlocks);
        continue;
      }

      // Standard Interview Q&A Bank
      if (/Interview Q&A Bank/i.test(heading)) {
        const parsed = parseInterviewQuestionsFromSection(sec.markdown, {
          noteSlug: slug,
          noteTitle: metaFields.title,
          noteNumber: metaFields.number,
          moduleSlug: modConfig.slug,
          moduleNumber: modConfig.number,
          moduleTitle: modConfig.title,
          difficultyTier: metaFields.difficultyTier,
          isBehavioral: false,
          isRapidFire: false,
        });
        for (const q of parsed) {
          const spokenRes = renderMarkdownWithMathAndLinks(q.spokenRaw, { sourceFileRel: rel, linkContext, highlightCode });
          const deepRes = q.deepDiveRaw
            ? renderMarkdownWithMathAndLinks(q.deepDiveRaw, { sourceFileRel: rel, linkContext, highlightCode })
            : null;
          const followRes = q.followUpRaw
            ? renderMarkdownWithMathAndLinks(q.followUpRaw, { sourceFileRel: rel, linkContext, highlightCode })
            : null;
          allWarnings.push(...spokenRes.warnings, ...(deepRes?.warnings || []), ...(followRes?.warnings || []));
          const item = {
            id: q.id,
            index: q.index,
            source: 'topic',
            noteSlug: q.noteSlug,
            noteTitle: q.noteTitle,
            noteNumber: q.noteNumber,
            moduleSlug: q.moduleSlug,
            moduleNumber: q.moduleNumber,
            moduleTitle: q.moduleTitle,
            tier: q.tier,
            difficultyTier: q.difficultyTier,
            question: q.question,
            spokenHtml: spokenRes.html,
            spokenText: q.spokenText,
            deepDiveHtml: deepRes ? deepRes.html : null,
            followUpHtml: followRes ? followRes.html : null,
            mcqEligible: q.mcqEligible,
          };
          noteQuestions.push(item);
          allQuestions.push(item);
        }
        toc.push({ id: 'interview-qa-bank', text: heading, level: 2 });
        continue;
      }

      // Spot the Bug / Master Puzzle Bank
      if (/Spot the Bug|Master Puzzle Bank/i.test(heading)) {
        const puzzles = parsePuzzlesFromSection(sec.markdown, slug);
        for (const p of puzzles) {
          const promptRes = renderMarkdownWithMathAndLinks(p.promptMd, { sourceFileRel: rel, linkContext, highlightCode });
          const solRes = renderMarkdownWithMathAndLinks(p.solutionMd, { sourceFileRel: rel, linkContext, highlightCode });
          allWarnings.push(...promptRes.warnings, ...solRes.warnings);
          notePuzzles.push({
            id: p.id,
            title: p.title,
            promptHtml: promptRes.html,
            solutionHtml: solRes.html,
          });
          totalPuzzles++;
        }
        toc.push({ id: 'puzzles-bank', text: heading, level: 2 });
        continue;
      }

      // Revision Box
      if (/Revision Box/i.test(heading)) {
        const rb = parseRevisionBox(sec.markdown, {
          slug,
          number: metaFields.number,
          title: metaFields.title,
          moduleSlug: modConfig.slug,
          moduleNumber: modConfig.number,
          moduleTitle: modConfig.title,
        });
        const renderedChecklist = rb.checklistItems.map((ci) => {
          const r = renderMarkdownWithMathAndLinks(ci.detailMd, { sourceFileRel: rel, linkContext, highlightCode });
          allWarnings.push(...r.warnings);
          return { id: ci.id, title: ci.title, detailHtml: r.html, rawText: ci.rawText };
        });
        noteRevisionBox = {
          noteSlug: rb.noteSlug,
          noteNumber: rb.noteNumber,
          noteTitle: rb.noteTitle,
          moduleSlug: rb.moduleSlug,
          moduleNumber: rb.moduleNumber,
          moduleTitle: rb.moduleTitle,
          asciiSummary: rb.asciiSummary,
          summaryBullets: rb.summaryBullets.map((b) => stripMarkdownFormatting(b)),
          checklistItems: renderedChecklist,
        };
        allRevisionBoxes.push(noteRevisionBox);
        toc.push({ id: 'revision-box', text: heading, level: 2 });
        continue;
      }

      // File 72 Cheat Sheets & Top 50 Gotchas
      if (isFile72 && /^Cheat Sheet\s+\d+:/i.test(cleanHeadingText)) {
        const r = renderMarkdownWithMathAndLinks(sec.markdown, { sourceFileRel: rel, linkContext, highlightCode });
        allWarnings.push(...r.warnings);
        file72CheatSheets.push({ id: headingId, title: cleanHeadingText, html: r.html });
      }
      if (isFile72 && /Top 50 Gotchas/i.test(heading)) {
        const r = renderMarkdownWithMathAndLinks(sec.markdown, { sourceFileRel: rel, linkContext, highlightCode });
        allWarnings.push(...r.warnings);
        file72TopGotchasHtml = r.html;
        for (const m of sec.markdown.matchAll(/^\d+\.\s+\*\*([^*]+)\*\*[:\s—-]*([^\n]+)/gm)) {
          const title = stripMarkdownFormatting(m[1]);
          const itemRes = renderMarkdownWithMathAndLinks(m[2].trim(), { sourceFileRel: rel, linkContext, highlightCode });
          file72TopGotchasItems.push({
            id: `gotcha-${file72TopGotchasItems.length + 1}`,
            title,
            html: itemRes.html,
          });
        }
      }

      // Semantic Callout Heading?
      const calloutVariant = classifyCalloutHeading(heading);
      if (calloutVariant && !/Key Terms/i.test(heading) && !/Trade-?Offs/i.test(heading)) {
        const res = renderMarkdownWithMathAndLinks(sec.markdown, { sourceFileRel: rel, linkContext, highlightCode });
        allWarnings.push(...res.warnings);
        toc.push({ id: headingId, text: heading, level: 2 });
        bodyBlocks.push({
          kind: 'callout',
          variant: calloutVariant,
          title: heading,
          id: headingId,
          html: res.html,
        });
        continue;
      }

      // Regular Section -> split Mermaid & Code cleanly, preserve H2/H3 in TOC
      toc.push({ id: headingId, text: heading, level: 2 });
      const h3Matches = [...sec.markdown.matchAll(/^###\s+(.+)$/gm)];
      for (const h3m of h3Matches) {
        const h3Text = stripMarkdownFormatting(h3m[1]);
        toc.push({ id: slugifyHeading(h3Text), text: h3Text, level: 3 });
      }
      if (calloutVariant === 'terms' || calloutVariant === 'tradeoffs') {
        const res = renderMarkdownWithMathAndLinks(sec.markdown, { sourceFileRel: rel, linkContext, highlightCode });
        allWarnings.push(...res.warnings);
        bodyBlocks.push({
          kind: 'callout',
          variant: calloutVariant,
          title: heading,
          id: headingId,
          html: res.html,
        });
      } else {
        pushSegmentsFromMarkdown(`## ${heading}\n\n${sec.markdown}`, `${slug}-sec-${sIdx}`, bodyBlocks);
      }
    }

    // Extract plain Key Terms for Search Index
    const termsSection = sections.find((s) => /Key Terms/i.test(s.heading || ''));
    const termsText = termsSection ? stripMarkdownFormatting(termsSection.markdown).slice(0, 600) : '';

    for (const t of metaFields.tags) {
      if (!tagCounts.has(t)) tagCounts.set(t, new Set());
      tagCounts.get(t).add(slug);
    }

    const noteMeta = {
      id: slug,
      number: metaFields.number,
      numberLabel: metaFields.numberLabel,
      slug,
      moduleSlug: modConfig.slug,
      moduleNumber: modConfig.number,
      moduleTitle: modConfig.title,
      title: metaFields.title,
      topic: metaFields.topic,
      rawDifficulty: metaFields.rawDifficulty,
      difficultyTier: metaFields.difficultyTier,
      estimatedMinutes: metaFields.estimatedMinutes,
      estimatedLabel: metaFields.estimatedLabel,
      javaVersions: metaFields.javaVersions,
      tags: metaFields.tags,
      wordCount,
      questionCount: noteQuestions.length,
      puzzleCount: notePuzzles.length,
      mermaidCount: bodyBlocks.filter((b) => b.kind === 'mermaid').length,
      exampleIds: [...noteExampleIds],
      video: metaFields.video,
      headings: toc.filter((h) => h.level === 2),
      prevSlug,
      nextSlug,
    };

    noteMetas.push(noteMeta);

    const noteDetail = {
      meta: noteMeta,
      toc: toc.map((item) => ({ ...item, text: cleanTocText(item.text) })),
      bodyBlocks,
      questions: noteQuestions,
      puzzles: notePuzzles,
      revisionBox: noteRevisionBox,
      relatedLinks,
    };
    writeFileSync(join(OUT_DIR, 'notes', `${slug}.json`), JSON.stringify(noteDetail));

    searchNotes.push({
      slug,
      number: metaFields.number,
      title: metaFields.title,
      moduleSlug: modConfig.slug,
      moduleNumber: modConfig.number,
      moduleTitle: modConfig.title,
      difficultyTier: metaFields.difficultyTier,
      tags: metaFields.tags,
      headingsText: toc.map((h) => h.text).join(' '),
      termsText,
      snippet: firstSnippet || metaFields.topic,
    });
  }

  // Meta docs
  const metaDocSummaries = [];
  for (const m of metaRaw) {
    const bodyBlocks = [];
    const toc = [];
    const sections = splitTopLevelSections(m.body);
    for (let sIdx = 0; sIdx < sections.length; sIdx++) {
      const sec = sections[sIdx];
      const segMd = sec.heading ? `## ${sec.heading}\n\n${sec.markdown}` : sec.markdown.replace(/^#\s+[^\n]+\n*/m, '');
      if (sec.heading) {
        toc.push({ id: slugifyHeading(sec.heading), text: sec.heading, level: 2 });
      }
      const segments = splitBlocksWithMermaidAndCode(segMd, `${m.slug}-${sIdx}`);
      for (const seg of segments) {
        if (seg.kind === 'markdown') {
          const { html, warnings } = renderMarkdownWithMathAndLinks(seg.markdown, {
            sourceFileRel: m.rel,
            linkContext,
            highlightCode,
          });
          allWarnings.push(...warnings);
          bodyBlocks.push({ kind: 'html', html });
        } else if (seg.kind === 'mermaid') {
          const check = validateMermaidSyntaxBasic(seg.code);
          if (!check.valid) {
            allWarnings.push({ type: 'mermaid-syntax', file: m.rel, source: seg.id, detail: check.error });
          }
          bodyBlocks.push({ kind: 'mermaid', id: seg.id, title: null, code: seg.code });
        } else if (seg.kind === 'code') {
          bodyBlocks.push({
            kind: 'code',
            id: seg.id,
            lang: seg.lang,
            filename: null,
            code: seg.code,
            html: highlightCode(seg.code, seg.lang),
            lineCount: seg.code.split('\n').length,
          });
        }
      }
    }
    const wordCount = countWords(m.body);
    totalWords += wordCount;
    const summary = {
      slug: m.slug,
      filename: m.file,
      title: m.title,
      wordCount,
      headings: toc,
    };
    metaDocSummaries.push(summary);
    writeFileSync(join(OUT_DIR, 'meta', `${m.slug}.json`), JSON.stringify({ meta: summary, toc, bodyBlocks }));
  }

  // Search questions
  for (const q of allQuestions) {
    searchQuestions.push({
      id: q.id,
      question: q.question,
      answerSnippet: q.spokenText.slice(0, 180),
      noteSlug: q.noteSlug,
      noteTitle: q.noteTitle,
      moduleSlug: q.moduleSlug,
      moduleNumber: q.moduleNumber,
      difficultyTier: q.difficultyTier,
      source: q.source,
    });
  }

  // Study Plan + Coverage Checklist
  const studyPlanBundle = parseStudyPlanAndChecklist(notesByNumber, notesBySlug, linkContext);
  const totalChecklistItems = studyPlanBundle.checklistByGuide.reduce((acc, g) => acc + g.items.length, 0);

  // Module summaries
  const modules = MODULES_CONFIG.map((cfg) => {
    const modNotes = noteMetas.filter((n) => n.moduleSlug === cfg.slug);
    const modQuestions = allQuestions.filter((q) => q.moduleSlug === cfg.slug);
    return {
      id: cfg.slug,
      number: cfg.number,
      slug: cfg.slug,
      title: cfg.title,
      shortTitle: cfg.shortTitle,
      description: cfg.description,
      guideSlugs: modNotes.map((n) => n.slug),
      noteCount: modNotes.length,
      estimatedMinutes: modNotes.reduce((sum, n) => sum + n.estimatedMinutes, 0),
      totalQuestions: modQuestions.length,
    };
  });

  const manifest = {
    generatedAt: new Date().toISOString(),
    stats: {
      totalGuides: noteMetas.length,
      totalMeta: metaDocSummaries.length,
      totalExamples: examples.length,
      totalQuestions: allQuestions.filter((q) => q.source !== 'rapid-fire').length,
      totalRapidFire: allQuestions.filter((q) => q.source === 'rapid-fire').length,
      totalPuzzles,
      totalMermaidDiagrams: totalMermaid,
      totalWords,
      totalChecklistItems,
    },
    modules,
    notes: noteMetas.map((n) => ({ ...n, headings: [] })),
    metaDocs: metaDocSummaries.map((m) => ({ ...m, headings: [] })),
    warnings: allWarnings,
  };

  const searchIndex = {
    notes: searchNotes,
    questions: searchQuestions,
    examples: examples.map((ex) => ({
      id: ex.id,
      slug: ex.slug,
      className: ex.className,
      fileName: ex.fileName,
      relativePath: ex.relativePath,
      noteSlug: ex.noteSlug,
      noteTitle: ex.noteTitle,
      moduleSlug: ex.moduleSlug,
      summary: ex.expectedOutputSummary,
    })),
    tags: [...tagCounts.entries()]
      .map(([tag, slugs]) => ({ tag, count: slugs.size, noteSlugs: [...slugs] }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag)),
  };

  const revisionBundle = {
    boxes: allRevisionBoxes,
    cheatSheets: file72CheatSheets,
    topGotchasHtml: file72TopGotchasHtml,
    topGotchasItems: file72TopGotchasItems,
  };

  mkdirSync(join(OUT_DIR, 'examples'), { recursive: true });
  for (const ex of examples) {
    writeFileSync(join(OUT_DIR, 'examples', `${ex.slug}.json`), JSON.stringify(ex));
  }
  const examplesCatalog = examples.map((ex) => ({
    ...ex,
    code: '',
    highlightedHtml: '',
  }));

  writeFileSync(join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest));
  writeFileSync(join(OUT_DIR, 'questions.json'), JSON.stringify(allQuestions));
  writeFileSync(join(OUT_DIR, 'revision.json'), JSON.stringify(revisionBundle));
  writeFileSync(join(OUT_DIR, 'study-plan.json'), JSON.stringify(studyPlanBundle));
  writeFileSync(join(OUT_DIR, 'examples.json'), JSON.stringify(examplesCatalog));
  writeFileSync(join(OUT_DIR, 'search-index.json'), JSON.stringify(searchIndex));

  const elapsed = Date.now() - startMs;
  const legacyWarn = allWarnings.filter((w) => w.type === 'legacy-link').length;
  const exWarn = allWarnings.filter((w) => w.type === 'example-link').length;
  const mermaidWarn = allWarnings.filter((w) => w.type === 'mermaid-syntax').length;

  console.log(`Built Java Interview Mastery content in ${elapsed}ms -> public/data/`);
  console.log(`  Topic guides:     ${manifest.stats.totalGuides}`);
  console.log(`  Meta docs:        ${manifest.stats.totalMeta}`);
  console.log(`  Java examples:    ${manifest.stats.totalExamples}`);
  console.log(`  Topic & STAR Q&A: ${manifest.stats.totalQuestions}`);
  console.log(`  Rapid-Fire Q&A:   ${manifest.stats.totalRapidFire}`);
  console.log(`  MCQ-eligible Q&A: ${allQuestions.filter((q) => q.mcqEligible).length}`);
  console.log(`  Puzzles:          ${manifest.stats.totalPuzzles}`);
  console.log(`  Mermaid diagrams: ${manifest.stats.totalMermaidDiagrams}`);
  console.log(`  Revision boxes:   ${allRevisionBoxes.length}`);
  console.log(`  Checklist items:  ${manifest.stats.totalChecklistItems}`);
  console.log(`  Total words:      ${manifest.stats.totalWords.toLocaleString()}`);
  console.log(`  Parse warnings:   ${allWarnings.length} (legacy links: ${legacyWarn}, file:// examples: ${exWarn}, mermaid: ${mermaidWarn})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
