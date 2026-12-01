import { Marked } from 'marked';
import katex from 'katex';

export const MODULES_CONFIG = [
  {
    number: '01',
    slug: '01-jvm-internals',
    title: 'JVM Internals',
    shortTitle: 'JVM Internals',
    description:
      'Architecture, classloading, object layout, GC algorithms, G1/ZGC/Shenandoah tuning, JIT optimizations, diagnostics, and FFM/Unsafe.',
  },
  {
    number: '02',
    slug: '02-language-fundamentals',
    title: 'Language Fundamentals',
    shortTitle: 'Language Fundamentals',
    description:
      'Types, strings, arrays, initialization order, OOP, overload resolution, enums, records, sealed hierarchies, JPMS, generics, exceptions, and proxies.',
  },
  {
    number: '03',
    slug: '03-collections',
    title: 'Collections',
    shortTitle: 'Collections',
    description:
      'Framework hierarchy, Big-O and memory overhead, Lists, HashMap internals, ConcurrentHashMap, queues, TimSort, Sequenced Collections, and custom hash keys.',
  },
  {
    number: '04',
    slug: '04-functional-and-modern-java',
    title: 'Functional & Modern Java',
    shortTitle: 'Functional & Modern',
    description:
      'Lambdas via invokedynamic, Stream pipeline fusion, custom collectors, parallel stream traps, Optional discipline, and java.time.',
  },
  {
    number: '05',
    slug: '05-concurrency',
    title: 'Concurrency & Virtual Threads',
    shortTitle: 'Concurrency',
    description:
      'Threads, ThreadLocal, monitors, Java Memory Model, locks & AQS, CAS & LongAdder, pools, CompletableFuture, Project Loom virtual threads, and live drills.',
  },
  {
    number: '06',
    slug: '06-io-security-platform',
    title: 'IO, Security & Platform',
    shortTitle: 'IO & Platform',
    description:
      'NIO channels and zero-copy, serialization defense, JDBC isolation, cryptography, classpath/jlink, and Java 8 to 25 LTS evolution.',
  },
  {
    number: '07',
    slug: '07-engineering-practices',
    title: 'Engineering Practices',
    shortTitle: 'Engineering Practices',
    description:
      'Thread-safe design patterns, SOLID and Effective Java idioms, structured logging, concurrent testing, and JMH microbenchmarking.',
  },
  {
    number: '08',
    slug: '08-interview-drills',
    title: 'Interview Drills',
    shortTitle: 'Interview Drills',
    description:
      'DSA collection idioms, core Java LLD systems, 90-minute machine coding blueprints, 100+ output puzzles, production triage, STAR leadership, and mocks.',
  },
];

// Known pre-rename relative link aliases found in the original corpus (kept intact in .md files)
export const LEGACY_SLUG_ALIASES = {
  '61-design-patterns-and-thread-safety': '61-design-patterns-in-java',
  '61-design-patterns-and-idiomatic-java': '61-design-patterns-in-java',
  '59-classpath-jar-and-modular-runtime': '59-classpath-jars-build-tools-and-jlink',
  '55-io-nio-and-nio2': '55-io-nio-nio2-and-networking',
  '45-atomic-variables-and-hardware-cas': '45-atomics-cas-and-lock-free-programming',
  '46-thread-pools-and-executors': '46-executors-and-thread-pools',
  '07-diagnostics-tools-and-profiling': '07-jvm-tools-monitoring-and-troubleshooting',
  '05-garbage-collection-algorithms-and-tuning': '05-gc-collectors-and-tuning',
  '26-records-sealed-classes-and-pattern-matching': '19-records-sealed-classes-and-pattern-matching',
  '12-object-methods-and-records-internals': '21-object-class-contract-copying-and-immutability',
  '28-collections-framework-overview': '28-collections-overview-hierarchy-and-complexity',
  '29-arraylist-and-linkedlist-internals': '29-list-implementations',
  '30-hashmap-and-hashset-internals': '30-hashmap-internals',
  '32-priorityqueue-and-arraydeque': '32-sets-queues-deques-and-priorityqueue',
  '54-concurrency-interview-scenarios': '54-concurrency-interview-scenarios',
};

export function slugifyHeading(text) {
  return String(text || '')
    .replace(/<[^>]*>/g, '')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export function stripMarkdownFormatting(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeDifficulty(raw) {
  const s = String(raw || '').toLowerCase().trim();
  if (!s) return 'Advanced';
  if (s.startsWith('core')) return 'Core';
  if (s.startsWith('intermediate')) return 'Intermediate';
  if (s.includes('staff') || s.includes('architect') || s.includes('principal') || s === 'expert') {
    return 'Expert / Staff';
  }
  return 'Advanced';
}

export function parseEstimatedMinutes(raw) {
  const s = String(raw || '');
  const nums = [...s.matchAll(/\d+/g)].map((m) => Number(m[0]));
  if (nums.length >= 2) return Math.round((nums[0] + nums[1]) / 2);
  if (nums.length === 1) return nums[0];
  return 45;
}

export function parseJavaVersions(raw) {
  const s = String(raw || '');
  const found = new Set();
  for (const m of s.matchAll(/\bJava\s+(\d+)\b/gi)) {
    found.add(`Java ${m[1]}`);
  }
  if (/8\s*(?:through|to|–|-)\s*25/i.test(s)) {
    for (const v of ['Java 8', 'Java 11', 'Java 17', 'Java 21', 'Java 25']) found.add(v);
  }
  if (/14\s*(?:to|-|–)\s*25/i.test(s)) {
    for (const v of ['Java 17', 'Java 21', 'Java 25']) found.add(v);
  }
  if (found.size === 0) {
    found.add('Java 8');
    found.add('Java 21');
  }
  return [...found].sort((a, b) => Number(a.replace(/\D+/g, '')) - Number(b.replace(/\D+/g, '')));
}

export function parseFrontmatter(markdown) {
  const normalized = markdown.replace(/\r\n?/g, '\n');
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(normalized);
  if (!m) return { frontmatter: {}, body: normalized };
  const fm = {};
  const lines = m[1].split('\n');
  let currentKey = null;
  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const listMatch = /^\s+-\s+(.*)$/.exec(line);
    if (listMatch && currentKey) {
      if (!Array.isArray(fm[currentKey])) fm[currentKey] = [];
      fm[currentKey].push(listMatch[1].trim());
      continue;
    }
    const kv = /^([a-zA-Z0-9_-]+):\s*(.*)$/.exec(line);
    if (kv) {
      currentKey = kv[1];
      const val = kv[2].trim();
      if (!val) {
        fm[currentKey] = [];
      } else if (val.startsWith('[') && val.endsWith(']')) {
        fm[currentKey] = val
          .slice(1, -1)
          .split(',')
          .map((x) => x.trim().replace(/^['"]|['"]$/g, ''))
          .filter(Boolean);
      } else {
        fm[currentKey] = val.replace(/^['"]|['"]$/g, '');
      }
    }
  }
  return { frontmatter: fm, body: normalized.slice(m[0].length) };
}

export function parseVideoSpec(rawVideo, rawChapters) {
  if (!rawVideo) return null;
  const url = typeof rawVideo === 'string' ? rawVideo.trim() : '';
  if (!url) return null;
  let provider = 'video';
  let embedUrl = null;
  const ytWatch = /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{6,})/.exec(url);
  if (ytWatch) {
    provider = 'youtube';
    embedUrl = `https://www.youtube-nocookie.com/embed/${ytWatch[1]}?enablejsapi=1`;
  } else if (/^[A-Za-z0-9_-]{11}$/.test(url)) {
    provider = 'youtube';
    embedUrl = `https://www.youtube-nocookie.com/embed/${url}?enablejsapi=1`;
  }
  const chapters = [];
  if (Array.isArray(rawChapters)) {
    for (const item of rawChapters) {
      const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s+(.+)$/.exec(String(item).trim());
      if (m) {
        const secs = m[3]
          ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3])
          : Number(m[1]) * 60 + Number(m[2]);
        chapters.push({ label: m[4].trim(), seconds: secs });
      }
    }
  }
  return { url, provider, embedUrl, chapters };
}

export function extractMetadata(body, filename, moduleConfig, frontmatter = {}) {
  const titleMatch = /^#\s+(.+)$/m.exec(body);
  const rawHeading = titleMatch ? titleMatch[1].trim() : filename.replace(/\.md$/, '');
  const title = rawHeading.replace(/^\d+[\.:]\s*/, '').trim();
  const numMatch = /^(\d{2})-/.exec(filename);
  const number = numMatch ? Number(numMatch[1]) : 0;
  const numberLabel = numMatch ? numMatch[1] : '00';

  const textMetaMatch = /^\s*```text\n([\s\S]*?)\n```/m.exec(body.slice(0, 1200));
  const textMeta = textMetaMatch ? textMetaMatch[1] : '';

  const sec1Match = /^##\s+1\.\s*(?:Title and )?Metadata(?: Block)?\s*\n([\s\S]*?)(?=\n---|\n##\s+2\.)/im.exec(body);
  const sec1 = sec1Match ? sec1Match[1] : '';

  const pickField = (key) => {
    const bulletRe = new RegExp(`-\\s*\\*\\*${key}\\*\\*:\\s*([^\\n]+)`, 'i');
    const plainRe = new RegExp(`^${key}:\\s*([^\\n]+)`, 'im');
    return (bulletRe.exec(sec1)?.[1] || plainRe.exec(textMeta)?.[1] || '').trim();
  };

  const topic = frontmatter.topic || pickField('Topic') || title;
  const rawDifficulty = frontmatter.difficulty || pickField('Difficulty') || 'Advanced';
  const difficultyTier = normalizeDifficulty(rawDifficulty);
  const estimatedLabel = frontmatter.readTime || pickField('Estimated Study Time') || '45 minutes';
  const estimatedMinutes = parseEstimatedMinutes(estimatedLabel);
  const javaVersionsRaw = pickField('Java Versions Covered');
  const javaVersions = parseJavaVersions(javaVersionsRaw);

  const tagSet = new Set([...javaVersions, moduleConfig.shortTitle]);
  if (Array.isArray(frontmatter.tags)) {
    for (const t of frontmatter.tags) tagSet.add(String(t));
  }
  for (const kw of topic.split(/[,/()]+/)) {
    const clean = kw.trim();
    if (clean.length >= 3 && clean.length <= 28 && !/^(and|the|with|for|java)$/i.test(clean)) {
      tagSet.add(clean);
    }
    if (tagSet.size >= 10) break;
  }

  return {
    number,
    numberLabel,
    title,
    topic,
    rawDifficulty,
    difficultyTier,
    estimatedMinutes,
    estimatedLabel,
    javaVersions,
    tags: [...tagSet],
    video: parseVideoSpec(frontmatter.video, frontmatter.chapters),
  };
}

export function resolveInternalLink(href, sourceFileRel, context) {
  if (!href || /^(https?:|mailto:|#)/i.test(href)) {
    return { resolved: href, warning: null };
  }

  // Handle hardcoded local file:///.../java-interview-mastery/... links without touching unrelated file:/// examples
  if (href.startsWith('file:///')) {
    const marker = '/java-interview-mastery/';
    const idx = href.indexOf(marker);
    if (idx === -1) {
      return { resolved: href, warning: null };
    }
    const relPath = decodeURIComponent(href.slice(idx + marker.length));
    const cleanRel = relPath.split('#')[0];
    const ex = context.examplesByPath.get(cleanRel) || context.examplesByName.get(cleanRel.split('/').pop());
    if (ex) {
      return {
        resolved: `/examples/${ex.slug}`,
        warning: {
          type: 'example-link',
          file: sourceFileRel,
          source: href,
          resolvedTo: `/examples/${ex.slug}`,
          detail: `Rewrote local file:// example link to /examples/${ex.slug}`,
        },
      };
    }
    const noteMatch = cleanRel.match(/([^/]+)\.md$/);
    if (noteMatch && context.notesBySlug.has(noteMatch[1])) {
      return {
        resolved: `/notes/${noteMatch[1]}`,
        warning: {
          type: 'legacy-link',
          file: sourceFileRel,
          source: href,
          resolvedTo: `/notes/${noteMatch[1]}`,
          detail: `Rewrote file:// markdown link to /notes/${noteMatch[1]}`,
        },
      };
    }
    return {
      resolved: '/examples',
      warning: {
        type: 'example-link',
        file: sourceFileRel,
        source: href,
        resolvedTo: '/examples',
        detail: `Unmatched local file:// reference routed to /examples catalog`,
      },
    };
  }

  const [rawTarget, rawAnchor] = href.split('#');
  const anchor = rawAnchor ? `#${slugifyHeading(rawAnchor)}` : '';
  if (!rawTarget) return { resolved: anchor, warning: null };

  // Example links
  if (rawTarget.endsWith('.java')) {
    const base = rawTarget.split('/').pop();
    const ex = context.examplesByPath.get(rawTarget.replace(/^(\.\.\/)+/, '')) || context.examplesByName.get(base);
    if (ex) {
      return { resolved: `/examples/${ex.slug}${anchor}`, warning: null };
    }
  }
  if (/examples\/README\.md$/i.test(rawTarget)) {
    return { resolved: `/examples${anchor}`, warning: null };
  }

  if (!rawTarget.endsWith('.md')) {
    return { resolved: href, warning: null };
  }

  const fileName = rawTarget.split('/').pop();
  const slug = fileName.replace(/\.md$/i, '');

  // Check meta docs
  if (context.metaByFilename.has(fileName)) {
    const meta = context.metaByFilename.get(fileName);
    if (meta.slug === '00-study-plan' || meta.slug === '00-coverage-checklist') {
      return {
        resolved: meta.slug === '00-coverage-checklist' ? `/study-plan?tab=checklist` : `/study-plan`,
        warning: null,
      };
    }
    return { resolved: `/meta/${meta.slug}${anchor}`, warning: null };
  }

  // Exact topic guide match
  if (context.notesBySlug.has(slug)) {
    return { resolved: `/notes/${slug}${anchor}`, warning: null };
  }

  // Explicit legacy alias match
  const alias = LEGACY_SLUG_ALIASES[slug];
  if (alias && context.notesBySlug.has(alias)) {
    return {
      resolved: `/notes/${alias}${anchor}`,
      warning: {
        type: 'legacy-link',
        file: sourceFileRel,
        source: href,
        resolvedTo: `/notes/${alias}${anchor}`,
        detail: `Resolved legacy link "${slug}" via alias map to "${alias}"`,
      },
    };
  }

  // Numeric prefix fallback (e.g. 07-diagnostics... -> 07-jvm-tools...)
  const numPrefix = /^(\d{2})-/.exec(slug);
  if (numPrefix && context.notesByNumber.has(Number(numPrefix[1]))) {
    const targetNote = context.notesByNumber.get(Number(numPrefix[1]));
    return {
      resolved: `/notes/${targetNote.slug}${anchor}`,
      warning: {
        type: 'legacy-link',
        file: sourceFileRel,
        source: href,
        resolvedTo: `/notes/${targetNote.slug}${anchor}`,
        detail: `Resolved legacy link "${slug}" via topic number ${numPrefix[1]} to "${targetNote.slug}"`,
      },
    };
  }

  return {
    resolved: null,
    warning: {
      type: 'legacy-link',
      file: sourceFileRel,
      source: href,
      detail: `Unresolved markdown link "${href}" in ${sourceFileRel}`,
    },
  };
}

/**
 * Protects $$...$$ display math and $...$ inline math outside code fences/spans
 * before passing markdown to Marked, then renders protected blocks with KaTeX.
 */
export function renderMarkdownWithMathAndLinks(md, { sourceFileRel, linkContext, highlightCode }) {
  const mathTokens = [];
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  let inFence = false;
  let fenceChar = '';
  const outLines = [];

  // Step 1: mask fenced code blocks temporarily so math detection never enters code fences
  const fenceStore = [];
  let tempBody = [];
  for (const line of lines) {
    const fm = /^(\s*)(```+|~~~+)(.*)$/.exec(line);
    if (!inFence && fm) {
      inFence = true;
      fenceChar = fm[2][0];
      tempBody = [line];
      continue;
    }
    if (inFence) {
      tempBody.push(line);
      if (new RegExp(`^\\s*${fenceChar}{3,}\\s*$`).test(line)) {
        const idx = fenceStore.length;
        fenceStore.push(tempBody.join('\n'));
        outLines.push(`@@FENCE_BLOCK_${idx}@@`);
        inFence = false;
        fenceChar = '';
        tempBody = [];
      }
      continue;
    }
    outLines.push(line);
  }
  if (inFence && tempBody.length) {
    const idx = fenceStore.length;
    fenceStore.push(tempBody.join('\n'));
    outLines.push(`@@FENCE_BLOCK_${idx}@@`);
  }

  let protectedText = outLines.join('\n');

  // Step 2: mask inline code spans `...`
  const inlineCodeStore = [];
  protectedText = protectedText.replace(/`([^`\n]+)`/g, (m) => {
    const idx = inlineCodeStore.length;
    inlineCodeStore.push(m);
    return `@@INLINE_CODE_${idx}@@`;
  });

  // Step 3: protect display math $$...$$
  protectedText = protectedText.replace(/\$\$([\s\S]+?)\$\$/g, (_, expr) => {
    const idx = mathTokens.length;
    const raw = expr.trim();
    let rendered;
    try {
      rendered = katex.renderToString(raw, {
        displayMode: true,
        output: 'html',
        throwOnError: false,
        strict: false,
      });
    } catch {
      rendered = `<pre class="math-fallback">${escapeHtml(raw)}</pre>`;
    }
    mathTokens.push(
      `<div class="math-display" tabindex="0" role="math" aria-label="${escapeHtml(raw)}"><span aria-hidden="true">${rendered}</span></div>`
    );
    return `@@MATH_TOKEN_${idx}@@`;
  });

  // Step 4: protect inline math $...$ (Pandoc spacing rule: opening $ followed by non-space, closing $ preceded by non-space & not followed by digit)
  protectedText = protectedText.replace(/(?<!\\)\$(?!\$)(\S[^\n$]*?\S|\S)(?<!\\)\$(?!\d)/g, (_, expr) => {
    const idx = mathTokens.length;
    const raw = expr.trim();
    let rendered;
    try {
      rendered = katex.renderToString(raw, {
        displayMode: false,
        output: 'html',
        throwOnError: false,
        strict: false,
      });
    } catch {
      rendered = `<code>${escapeHtml(raw)}</code>`;
    }
    mathTokens.push(
      `<span class="math-inline" role="math" aria-label="${escapeHtml(raw)}"><span aria-hidden="true">${rendered}</span></span>`
    );
    return `@@MATH_TOKEN_${idx}@@`;
  });

  // Step 5: restore inline code and fence blocks before Marked parses
  protectedText = protectedText.replace(/@@INLINE_CODE_(\d+)@@/g, (_, idx) => inlineCodeStore[Number(idx)]);
  protectedText = protectedText.replace(/@@FENCE_BLOCK_(\d+)@@/g, (_, idx) => fenceStore[Number(idx)]);

  const warnings = [];
  const usedHeadingIds = new Map();
  const nextHeadingId = (text) => {
    const base = slugifyHeading(text) || 'section';
    const count = usedHeadingIds.get(base) || 0;
    usedHeadingIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  const marked = new Marked({ gfm: true, breaks: false });
  const renderer = {
    heading({ tokens, depth }) {
      const inner = this.parser.parseInline(tokens);
      const id = nextHeadingId(inner);
      if (depth === 2 || depth === 3) {
        return `<h${depth} id="${id}" class="note-heading note-heading--h${depth}"><a class="heading-anchor" href="#${id}" aria-label="Link to section">#</a><span>${inner}</span></h${depth}>\n`;
      }
      return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      let finalHref = href || '';
      if (linkContext) {
        const res = resolveInternalLink(finalHref, sourceFileRel, linkContext);
        if (res.warning) warnings.push(res.warning);
        if (res.resolved !== null) finalHref = res.resolved;
      }
      const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
      const isExternal = /^https?:\/\//i.test(finalHref);
      const externalAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
      const internalAttr = !isExternal && finalHref.startsWith('/') ? ` data-internal-link="${escapeHtml(finalHref)}"` : '';
      return `<a href="${escapeHtml(finalHref)}"${titleAttr}${externalAttrs}${internalAttr}>${text}</a>`;
    },
    table(token) {
      let header = '';
      let body = '';
      const headRow = token.header
        .map((cell) => {
          const align = cell.align ? ` style="text-align:${cell.align}"` : '';
          return `<th${align}>${this.parser.parseInline(cell.tokens)}</th>`;
        })
        .join('');
      header = `<thead><tr>${headRow}</tr></thead>`;
      const bodyRows = token.rows
        .map((row) => {
          const cells = row
            .map((cell) => {
              const align = cell.align ? ` style="text-align:${cell.align}"` : '';
              return `<td${align}>${this.parser.parseInline(cell.tokens)}</td>`;
            })
            .join('');
          return `<tr>${cells}</tr>`;
        })
        .join('');
      body = `<tbody>${bodyRows}</tbody>`;
      return `<div class="table-scroll" tabindex="0" aria-label="Scrollable comparison table"><table>${header}${body}</table></div>\n`;
    },
    blockquote({ tokens }) {
      const rawInner = this.parser.parse(tokens);
      const alertMatch = /^\s*<p>\s*\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]\s*/i.exec(rawInner);
      if (alertMatch) {
        const kind = alertMatch[1].toLowerCase();
        const label = kind === 'tip' ? 'Tip' : kind === 'warning' || kind === 'caution' ? 'Warning' : 'Note';
        const cleaned = rawInner.replace(/^\s*<p>\s*\[!(?:NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]\s*(?:<br\s*\/?>)?/i, '<p>');
        return `<aside class="callout-inline callout-inline--${kind}"><div class="callout-inline__title">${label}</div>${cleaned}</aside>\n`;
      }
      return `<blockquote>${rawInner}</blockquote>\n`;
    },
    code({ text, lang }) {
      const normalizedLang = (lang || 'text').trim().toLowerCase();
      if (highlightCode) {
        return highlightCode(text, normalizedLang);
      }
      return `<pre class="code-fallback"><code class="language-${escapeHtml(normalizedLang)}">${escapeHtml(text)}</code></pre>\n`;
    },
  };
  marked.use({ renderer });

  let html = marked.parse(protectedText);
  html = html.replace(/@@MATH_TOKEN_(\d+)@@/g, (_, idx) => mathTokens[Number(idx)]);
  return { html, warnings };
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function splitTopLevelSections(markdown) {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const sections = [];
  let current = { heading: null, bodyLines: [] };
  let inFence = false;
  let fenceChar = '';

  for (const line of lines) {
    const fm = /^(\s*)(```+|~~~+)/.exec(line);
    if (!inFence && fm) {
      inFence = true;
      fenceChar = fm[2][0];
      current.bodyLines.push(line);
      continue;
    }
    if (inFence) {
      current.bodyLines.push(line);
      if (new RegExp(`^\\s*${fenceChar}{3,}\\s*$`).test(line)) {
        inFence = false;
        fenceChar = '';
      }
      continue;
    }
    const h2 = /^##\s+(.+)$/.exec(line);
    if (h2) {
      if (current.heading !== null || current.bodyLines.some((l) => l.trim() && l.trim() !== '---')) {
        sections.push({ heading: current.heading, markdown: current.bodyLines.join('\n') });
      }
      current = { heading: h2[1].trim(), bodyLines: [] };
      continue;
    }
    current.bodyLines.push(line);
  }
  if (current.heading !== null || current.bodyLines.some((l) => l.trim())) {
    sections.push({ heading: current.heading, markdown: current.bodyLines.join('\n') });
  }
  return sections;
}

export function classifyCalloutHeading(heading) {
  const h = String(heading || '').toLowerCase();
  if (/why interviewers ask/.test(h)) return 'why';
  if (/key terms in simple/.test(h)) return 'terms';
  if (/gotchas and traps|common algorithmic traps|common gotchas/.test(h)) return 'gotchas';
  if (/common wrong answers/.test(h)) return 'wrong-answers';
  if (/production reality/.test(h)) return 'production';
  if (/trade-?offs and decision/.test(h)) return 'tradeoffs';
  if (/version evolution/.test(h)) return 'evolution';
  return null;
}

export function isMcqSuitable(questionText, spokenText, source) {
  if (source === 'behavioral') return false;
  const clean = stripMarkdownFormatting(spokenText);
  if (clean.length < 18 || clean.length > 420) return false;
  if (/\b(tell me about a time|describe a situation|walk me through a conflict)\b/i.test(questionText)) {
    return false;
  }
  if (/1\)\s+.*2\)\s+.*3\)\s+/s.test(clean) && clean.length > 280) return false;
  return true;
}

export function parseInterviewQuestionsFromSection(sectionMd, contextInfo) {
  const { noteSlug, noteTitle, noteNumber, moduleSlug, moduleNumber, moduleTitle, difficultyTier, isBehavioral, isRapidFire } =
    contextInfo;
  const questions = [];

  if (isRapidFire) {
    // Pattern C: File 70 sections ## Module 01 .. ## Module 08
    const targetModule = MODULES_CONFIG.find((m) => m.number === contextInfo.rapidFireModuleNumber);
    const modSlug = targetModule ? targetModule.slug : moduleSlug;
    const modNumber = targetModule ? targetModule.number : moduleNumber;
    const modTitle = targetModule ? targetModule.title : moduleTitle;

    const itemRegex = /(?:^|\n)(\d+)\.\s+\*\*(.+?)\*\*\s*\n([\s\S]*?)(?=\n\d+\.\s+\*\*|$)/g;
    for (const m of sectionMd.matchAll(itemRegex)) {
      const idx = Number(m[1]);
      const qText = stripMarkdownFormatting(m[2]);
      const rest = m[3];
      const ansMatch = /-\s+\*Answer\*:\s*([\s\S]*)$/i.exec(rest);
      const spokenRaw = (ansMatch ? ansMatch[1] : rest).trim().replace(/^["']|["']$/g, '');
      const spokenText = stripMarkdownFormatting(spokenRaw);
      if (!qText || !spokenText) continue;
      questions.push({
        id: `${noteSlug}-rf-${idx}`,
        index: idx,
        source: 'rapid-fire',
        noteSlug,
        noteTitle,
        noteNumber,
        moduleSlug: modSlug,
        moduleNumber: modNumber,
        moduleTitle: modTitle,
        tier: 'intermediate',
        difficultyTier,
        question: qText,
        spokenRaw,
        deepDiveRaw: null,
        followUpRaw: null,
        spokenText,
        mcqEligible: isMcqSuitable(qText, spokenText, 'rapid-fire'),
      });
    }
    return questions;
  }

  if (isBehavioral) {
    // File 69: ### Scenario N: ...
    const blocks = sectionMd.split(/\n(?=^\s*###\s+Scenario\s+\d+)/im).filter((b) => /^\s*###\s+Scenario/i.test(b));
    blocks.forEach((block, i) => {
      const head = /^\s*###\s+([^\n]+)/.exec(block)?.[1]?.trim() || `Scenario ${i + 1}`;
      const qLine = /-\s+\*\*Question\*\*:\s*([^\n]+)/i.exec(block)?.[1] || head;
      const qClean = stripMarkdownFormatting(qLine).replace(/^["'*]+|["'*]+$/g, '');
      const bodyRaw = block.replace(/^\s*###\s+[^\n]+\n/, '').replace(/-\s+\*\*Question\*\*:[^\n]*\n?/i, '').trim();
      const spokenText = stripMarkdownFormatting(bodyRaw);
      questions.push({
        id: `${noteSlug}-beh-${i + 1}`,
        index: i + 1,
        source: 'behavioral',
        noteSlug,
        noteTitle,
        noteNumber,
        moduleSlug,
        moduleNumber,
        moduleTitle,
        tier: 'senior-staff',
        difficultyTier,
        question: qClean,
        spokenRaw: bodyRaw,
        deepDiveRaw: null,
        followUpRaw: null,
        spokenText,
        mcqEligible: false,
      });
    });
    return questions;
  }

  // Pattern A (#### Qn:) vs Pattern B (numbered 1. **...** under tier headings)
  const hasH4 = /^####\s+Q\d+/m.test(sectionMd);
  if (hasH4) {
    let currentTier = 'warm-up';
    const lines = sectionMd.split('\n');
    const chunks = [];
    let activeChunk = null;
    for (const line of lines) {
      const h3 = /^###\s+(.+)$/.exec(line);
      if (h3) {
        if (/intermediate/i.test(h3[1])) currentTier = 'intermediate';
        else if (/senior|staff|architect/i.test(h3[1])) currentTier = 'senior-staff';
        else currentTier = 'warm-up';
        continue;
      }
      const q4 = /^####\s+Q(\d+):\s*(.+)$/.exec(line);
      if (q4) {
        if (activeChunk) chunks.push(activeChunk);
        activeChunk = { index: Number(q4[1]), question: q4[2].trim(), tier: currentTier, lines: [] };
        continue;
      }
      if (activeChunk) activeChunk.lines.push(line);
    }
    if (activeChunk) chunks.push(activeChunk);

    for (const ch of chunks) {
      const block = ch.lines.join('\n').trim();
      const spokenMatch = /-\s+\*\*(?:60-Second )?(?:Spoken )?Answer(?:\s*\(60s\))?\*\*:\s*([\s\S]*?)(?=\n-\s+\*\*(?:Deep Dive|Follow-?[Uu]p)|$)/i.exec(block);
      const deepMatch = /-\s+\*\*Deep Dive(?: Answer)?\*\*:\s*([\s\S]*?)(?=\n-\s+\*\*(?:Follow-?[Uu]p)|$)/i.exec(block);
      const followMatch = /-\s+\*\*(?:Staff )?Follow-?[Uu]p(?:\s*\/\s*Gotcha)?\*\*:\s*([\s\S]*)$/i.exec(block);

      const spokenRaw = (spokenMatch ? spokenMatch[1] : block).trim().replace(/^"|"$/g, '');
      const spokenText = stripMarkdownFormatting(spokenRaw);
      const qClean = stripMarkdownFormatting(ch.question);
      questions.push({
        id: `${noteSlug}-q-${ch.index}`,
        index: ch.index,
        source: 'topic',
        noteSlug,
        noteTitle,
        noteNumber,
        moduleSlug,
        moduleNumber,
        moduleTitle,
        tier: ch.tier,
        difficultyTier,
        question: qClean,
        spokenRaw,
        deepDiveRaw: deepMatch ? deepMatch[1].trim() : null,
        followUpRaw: followMatch ? followMatch[1].trim() : null,
        spokenText,
        mcqEligible: isMcqSuitable(qClean, spokenText, 'topic'),
      });
    }
    return questions;
  }

  // Pattern B: tier headings ### Warm-up / Intermediate / Senior/Staff + 1. **Question**
  let currentTier = 'warm-up';
  const lines = sectionMd.split('\n');
  const chunks = [];
  let active = null;
  for (const line of lines) {
    const h3 = /^###\s+(.+)$/.exec(line);
    if (h3) {
      if (/intermediate/i.test(h3[1])) currentTier = 'intermediate';
      else if (/senior|staff|architect/i.test(h3[1])) currentTier = 'senior-staff';
      else currentTier = 'warm-up';
      continue;
    }
    const qNum = /^(\d+)\.\s+\*\*(.+?)\*\*\s*$/.exec(line);
    if (qNum) {
      if (active) chunks.push(active);
      active = { index: Number(qNum[1]), question: qNum[2].trim(), tier: currentTier, lines: [] };
      continue;
    }
    if (active) active.lines.push(line);
  }
  if (active) chunks.push(active);

  for (const ch of chunks) {
    const block = ch.lines.join('\n').trim();
    const spokenMatch = /-\s+\*(?:60-Second )?(?:Spoken )?Answer(?:\s*\(60s\))?\*:\s*([\s\S]*?)(?=\n\s*-\s+\*(?:Deep Dive|Follow-?[Uu]p)|$)/i.exec(block);
    const deepMatch = /-\s+\*Deep Dive(?: Answer)?\*:\s*([\s\S]*?)(?=\n\s*-\s+\*(?:Follow-?[Uu]p)|$)/i.exec(block);
    const followMatch = /-\s+\*(?:Staff )?Follow-?[Uu]p(?:\s*\/\s*Gotcha)?\*:\s*([\s\S]*)$/i.exec(block);

    const spokenRaw = (spokenMatch ? spokenMatch[1] : block).trim().replace(/^"|"$/g, '');
    const spokenText = stripMarkdownFormatting(spokenRaw);
    const qClean = stripMarkdownFormatting(ch.question);
    questions.push({
      id: `${noteSlug}-q-${ch.index}`,
      index: ch.index,
      source: 'topic',
      noteSlug,
      noteTitle,
      noteNumber,
      moduleSlug,
      moduleNumber,
      moduleTitle,
      tier: ch.tier,
      difficultyTier,
      question: qClean,
      spokenRaw,
      deepDiveRaw: deepMatch ? deepMatch[1].trim() : null,
      followUpRaw: followMatch ? followMatch[1].trim() : null,
      spokenText,
      mcqEligible: isMcqSuitable(qClean, spokenText, 'topic'),
    });
  }

  return questions;
}

export function parsePuzzlesFromSection(sectionMd, noteSlug) {
  const lines = sectionMd.split('\n');
  const blocks = [];
  let active = null;
  let inFence = false;

  for (const line of lines) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (!inFence) {
      const h3 = /^\s*###\s+(.+)$/.exec(line);
      if (h3) {
        if (active) blocks.push(active);
        active = { title: h3[1].trim(), lines: [] };
        continue;
      }
    }
    if (active) active.lines.push(line);
  }
  if (active) blocks.push(active);

  const puzzles = [];
  blocks.forEach((b, idx) => {
    // Strip accidental 4-space indentation caused by indented ### blocks in file 02
    const minIndent = b.lines
      .filter((l) => l.trim().length > 0)
      .reduce((min, l) => Math.min(min, /^\s*/.exec(l)[0].length), Infinity);
    const normalizedLines =
      minIndent >= 4 && minIndent < Infinity ? b.lines.map((l) => l.slice(4)) : b.lines;
    const raw = normalizedLines.join('\n').trim();

    let promptMd = raw;
    let solutionMd = '';

    const detMatch = /<details>\s*<summary>[\s\S]*?<\/summary>([\s\S]*?)<\/details>/i.exec(raw);
    if (detMatch) {
      promptMd = raw.slice(0, detMatch.index).replace(/\n####\s+What[^\n]*$/im, '').trim();
      solutionMd = detMatch[1].trim();
    } else {
      const solH4 = /\n####\s+Solution\b[^\n]*\n([\s\S]*)$/i.exec(raw);
      if (solH4) {
        promptMd = raw.slice(0, solH4.index).trim();
        solutionMd = solH4[1].trim();
      } else {
        const incMatch = /\n(-\s+\*\*(?:What Happens in Production|Why it Fails)\*\*:[\s\S]*)$/i.exec(raw);
        if (incMatch) {
          promptMd = raw.slice(0, incMatch.index).trim();
          solutionMd = incMatch[1].trim();
        }
      }
    }

    if (!solutionMd) return;
    puzzles.push({
      id: `${noteSlug}-puzzle-${idx + 1}`,
      title: stripMarkdownFormatting(b.title),
      promptMd,
      solutionMd,
    });
  });

  return puzzles;
}

export function parseRevisionBox(sectionMd, noteInfo) {
  const asciiMatch = /```(?:text)?\n([\s\S]*?)\n```/.exec(sectionMd);
  const asciiSummary = asciiMatch ? asciiMatch[1].trim() : null;

  const beforeChecklist = sectionMd.split(/###\s+.*?(?:Rapid|Checklist)/i)[0] || sectionMd;
  const summaryBullets = [];
  for (const m of beforeChecklist.replace(/```[\s\S]*?```/g, '').matchAll(/^-\s+(.+)$/gm)) {
    summaryBullets.push(m[1].trim());
  }

  const checklistPart = sectionMd.split(/###\s+.*?(?:Rapid|Checklist)/i)[1] || '';
  const checklistItems = [];
  const itemRe = /^\d+\.\s+(?:\[\s*\]\s+)?(?:\*\*([^*]+)\*\*[:\s—-]*([\s\S]*?)|([^\n]+))$/gm;
  let itemIdx = 0;
  for (const m of checklistPart.matchAll(itemRe)) {
    itemIdx++;
    if (m[1]) {
      checklistItems.push({
        id: `${noteInfo.slug}-rev-${itemIdx}`,
        title: stripMarkdownFormatting(m[1]).replace(/:$/, ''),
        detailMd: m[2].trim(),
        rawText: `${stripMarkdownFormatting(m[1])}: ${stripMarkdownFormatting(m[2])}`,
      });
    } else if (m[3]) {
      checklistItems.push({
        id: `${noteInfo.slug}-rev-${itemIdx}`,
        title: `Point ${itemIdx}`,
        detailMd: m[3].trim(),
        rawText: stripMarkdownFormatting(m[3]),
      });
    }
  }

  return {
    noteSlug: noteInfo.slug,
    noteNumber: noteInfo.number,
    noteTitle: noteInfo.title,
    moduleSlug: noteInfo.moduleSlug,
    moduleNumber: noteInfo.moduleNumber,
    moduleTitle: noteInfo.moduleTitle,
    asciiSummary,
    summaryBullets,
    checklistItems,
  };
}

export function parseMockRounds(sections, noteSlug) {
  const rounds = [];
  for (const sec of sections) {
    const m = /^Mock Round\s+(\d+):\s*(.+)$/i.exec(sec.heading || '');
    if (!m) continue;
    const roundNumber = Number(m[1]);
    const title = m[2].trim();
    const exchanges = [];
    let rubricScore = '';
    const lines = sec.markdown.split('\n');
    let currentRole = null;
    let buffer = [];
    const flush = () => {
      if (currentRole && buffer.length) {
        exchanges.push({ role: currentRole, rawMd: buffer.join('\n').trim() });
      }
      buffer = [];
    };
    for (const line of lines) {
      const roleM = /^-\s+\*\*(Interviewer|Candidate)\*\*:\s*(.*)$/.exec(line);
      if (roleM) {
        flush();
        currentRole = roleM[1];
        buffer.push(roleM[2].replace(/^"|"$/g, ''));
        continue;
      }
      const rubM = /^-\s+\*\*Interviewer Rubric Score\*\*:\s*(.*)$/i.exec(line);
      if (rubM) {
        flush();
        currentRole = null;
        rubricScore = rubM[1].trim();
        continue;
      }
      if (currentRole && (line.startsWith('  ') || line.trim() === '')) {
        buffer.push(line.replace(/^  /, '').replace(/"$/, ''));
      }
    }
    flush();
    rounds.push({ id: `${noteSlug}-round-${roundNumber}`, roundNumber, title, exchanges, rubricScore });
  }
  return rounds;
}

export function splitBlocksWithMermaidAndCode(md, idPrefix) {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const segments = [];
  let mdBuffer = [];
  let inFence = false;
  let fenceLang = '';
  let fenceChar = '';
  let codeLines = [];
  let blockCounter = 0;

  const flushMd = () => {
    const text = mdBuffer.join('\n').trim();
    if (text) segments.push({ kind: 'markdown', markdown: text });
    mdBuffer = [];
  };

  for (const line of lines) {
    const openMatch = /^(\s*)(```+|~~~+)([^\n]*)$/.exec(line);
    if (!inFence && openMatch && openMatch[1].length < 4) {
      flushMd();
      inFence = true;
      fenceChar = openMatch[2][0];
      fenceLang = openMatch[3].trim().toLowerCase();
      codeLines = [];
      continue;
    }
    if (inFence) {
      if (new RegExp(`^\\s*${fenceChar}{3,}\\s*$`).test(line)) {
        blockCounter++;
        const code = codeLines.join('\n');
        if (fenceLang === 'mermaid') {
          segments.push({ kind: 'mermaid', id: `${idPrefix}-m-${blockCounter}`, code });
        } else {
          segments.push({ kind: 'code', id: `${idPrefix}-c-${blockCounter}`, lang: fenceLang || 'text', code });
        }
        inFence = false;
        fenceLang = '';
        fenceChar = '';
        codeLines = [];
      } else {
        codeLines.push(line);
      }
      continue;
    }
    mdBuffer.push(line);
  }
  flushMd();
  return segments;
}

export function normalizeMermaidCode(code) {
  let out = String(code || '').replace(/\r\n?/g, '\n');
  const firstLine = out
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('%%'));
  if (!firstLine) return { code: out, normalized: false };

  let changed = false;

  if (/^sequenceDiagram\b/i.test(firstLine)) {
    const fixedLines = out.split('\n').map((line) => {
      let updated = line;
      const noteM = /^(\s*Note\s+(?:over|left of|right of)\s+)([A-Za-z0-9_]+(?:\s*,\s*[A-Za-z0-9_]+){2,})(\s*:.*)$/i.exec(updated);
      if (noteM) {
        const parts = noteM[2].split(',').map((p) => p.trim());
        updated = `${noteM[1]}${parts[0]},${parts[parts.length - 1]}${noteM[3]}`;
        changed = true;
      }
      if (/:/.test(updated) && /;/.test(updated) && !/^\s*(?:%%|style|classDef)\b/i.test(updated)) {
        const colonIdx = updated.indexOf(':');
        const head = updated.slice(0, colonIdx + 1);
        const tail = updated.slice(colonIdx + 1).replace(/;/g, '#59;');
        changed = true;
        updated = head + tail;
      }
      return updated;
    });
    out = fixedLines.join('\n');
  } else if (/^(?:flowchart|graph)\b/i.test(firstLine)) {
    // 1. Quote edge labels |...| containing parentheses or quotes when unquoted
    const edgeFixed = out.replace(/\|([^|"\n]*[()][^|"\n]*)\|/g, (_, label) => {
      changed = true;
      return `|"${label.replace(/"/g, "'")}"|`;
    });
    // 2. Replace C-style escaped quotes \" inside ["..."] node labels with #quot;
    const quoteFixed = edgeFixed.replace(/\\"/g, () => {
      changed = true;
      return '#quot;';
    });
    out = quoteFixed;
  }

  return { code: out, normalized: changed };
}

export function validateMermaidSyntaxBasic(code) {
  const trimmed = String(code || '').trim();
  if (!trimmed) return { valid: false, error: 'Empty mermaid diagram' };
  const firstNonComment = trimmed
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('%%'));
  if (!firstNonComment) return { valid: false, error: 'No diagram header' };
  const validStarts = /^(flowchart|graph|sequenceDiagram|stateDiagram|stateDiagram-v2|classDiagram|erDiagram|gantt|journey|pie|mindmap|timeline|gitGraph|quadrantChart)\b/;
  if (!validStarts.test(firstNonComment)) {
    return { valid: false, error: `Unsupported or malformed Mermaid header: "${firstNonComment}"` };
  }
  return { valid: true, error: null };
}
