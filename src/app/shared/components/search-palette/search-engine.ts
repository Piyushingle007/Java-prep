import Fuse, { FuseResult, RangeTuple } from 'fuse.js';
import {
  SearchExampleEntry,
  SearchIndexBundle,
  SearchNoteEntry,
  SearchQuestionEntry,
  SearchTagEntry,
} from '../../../core/models/study.models';

export type SearchHitKind = 'note' | 'question' | 'example' | 'tag';

export interface SearchHit {
  id: string;
  kind: SearchHitKind;
  titleHtml: string;
  subtitleHtml: string;
  metaText: string;
  route: string[];
  queryParams?: Record<string, string>;
  fragment?: string;
}

export interface SearchResultGroups {
  notes: SearchHit[];
  questions: SearchHit[];
  examples: SearchHit[];
  tags: SearchHit[];
  flat: SearchHit[];
  totalCount: number;
}

export const SUGGESTED_SEARCH_QUERIES: readonly string[] = [
  'HashMap',
  'JMM',
  'Virtual Threads',
  'GC',
];

const DIFFICULTY_SHORT_MAP: Record<string, string> = {
  Core: 'Core',
  Intermediate: 'Intermediate',
  Advanced: 'Advanced',
  'Expert / Staff': 'Expert / Staff',
};

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function mergeRanges(indices: readonly RangeTuple[]): RangeTuple[] {
  if (indices.length === 0) return [];
  const sorted = [...indices]
    .filter(([start, end]) => end >= start)
    .sort((a, b) => a[0] - b[0]);
  const merged: RangeTuple[] = [];
  for (const [start, end] of sorted) {
    const prev = merged[merged.length - 1];
    if (!prev || start > prev[1] + 1) {
      merged.push([start, end]);
    } else if (end > prev[1]) {
      prev[1] = end;
    }
  }
  return merged;
}

export function highlightMatches(text: string, indices: readonly RangeTuple[] | undefined): string {
  if (!text) return '';
  if (!indices || indices.length === 0) {
    return escapeHtml(text);
  }
  const merged = mergeRanges(indices);
  let out = '';
  let cursor = 0;
  for (const [start, end] of merged) {
    if (start > cursor) {
      out += escapeHtml(text.slice(cursor, start));
    }
    const clampedEnd = Math.min(text.length - 1, end);
    out += `<mark class="search-mark">${escapeHtml(text.slice(start, clampedEnd + 1))}</mark>`;
    cursor = clampedEnd + 1;
  }
  if (cursor < text.length) {
    out += escapeHtml(text.slice(cursor));
  }
  return out;
}

function findFieldIndices<T>(result: FuseResult<T>, key: string): readonly RangeTuple[] | undefined {
  return result.matches?.find((m) => m.key === key)?.indices;
}

export class StudySearchEngine {
  private readonly noteFuse: Fuse<SearchNoteEntry>;
  private readonly questionFuse: Fuse<SearchQuestionEntry>;
  private readonly exampleFuse: Fuse<SearchExampleEntry>;
  private readonly tagFuse: Fuse<SearchTagEntry>;
  private readonly index: SearchIndexBundle;

  constructor(index: SearchIndexBundle) {
    this.index = index;

    this.noteFuse = new Fuse(index.notes, {
      keys: [
        { name: 'title', weight: 0.55 },
        { name: 'tags', weight: 0.2 },
        { name: 'headingsText', weight: 0.12 },
        { name: 'termsText', weight: 0.08 },
        { name: 'snippet', weight: 0.05 },
      ],
      threshold: 0.34,
      includeScore: true,
      includeMatches: true,
      ignoreLocation: true,
      minMatchCharLength: 2,
    });

    this.questionFuse = new Fuse(index.questions, {
      keys: [
        { name: 'question', weight: 0.65 },
        { name: 'answerSnippet', weight: 0.25 },
        { name: 'noteTitle', weight: 0.1 },
      ],
      threshold: 0.36,
      includeMatches: true,
      ignoreLocation: true,
      minMatchCharLength: 2,
    });

    this.exampleFuse = new Fuse(index.examples, {
      keys: [
        { name: 'className', weight: 0.45 },
        { name: 'fileName', weight: 0.25 },
        { name: 'summary', weight: 0.2 },
        { name: 'noteTitle', weight: 0.1 },
      ],
      threshold: 0.34,
      includeMatches: true,
      ignoreLocation: true,
      minMatchCharLength: 2,
    });

    this.tagFuse = new Fuse(index.tags, {
      keys: [{ name: 'tag', weight: 1 }],
      threshold: 0.26,
      includeMatches: true,
      ignoreLocation: true,
      minMatchCharLength: 2,
    });
  }

  search(rawQuery: string): SearchResultGroups {
    const query = rawQuery.trim();
    if (!query) {
      return { notes: [], questions: [], examples: [], tags: [], flat: [], totalCount: 0 };
    }

    const qLower = query.toLowerCase();
    const noteResults = this.noteFuse
      .search(query, { limit: 15 })
      .sort((a, b) => {
        const aTitle = a.item.title.toLowerCase();
        const bTitle = b.item.title.toLowerCase();
        const aExact = aTitle.startsWith(qLower) ? -0.35 : aTitle.includes(qLower) ? -0.15 : 0;
        const bExact = bTitle.startsWith(qLower) ? -0.35 : bTitle.includes(qLower) ? -0.15 : 0;
        return aExact + (a.score ?? 0) - (bExact + (b.score ?? 0));
      })
      .slice(0, 6);

    const noteHits: SearchHit[] = noteResults.map((res) => {
      const item = res.item;
      const numStr = String(item.number).padStart(2, '0');
      const titleHtml = `${numStr}. ${highlightMatches(item.title, findFieldIndices(res, 'title'))}`;
      const snippetIdx = findFieldIndices(res, 'snippet');
      const subtitleHtml = item.snippet
        ? highlightMatches(item.snippet, snippetIdx)
        : escapeHtml(item.moduleTitle);
      return {
        id: `note-${item.slug}`,
        kind: 'note',
        titleHtml,
        subtitleHtml,
        metaText: `Module ${item.moduleNumber} ${DIFFICULTY_SHORT_MAP[item.difficultyTier] ?? item.difficultyTier}`,
        route: ['/notes', item.slug],
      };
    });

    const questionHits: SearchHit[] = this.questionFuse.search(query, { limit: 6 }).map((res) => {
      const item = res.item;
      return {
        id: `q-${item.id}`,
        kind: 'question',
        titleHtml: highlightMatches(item.question, findFieldIndices(res, 'question')),
        subtitleHtml: highlightMatches(item.answerSnippet, findFieldIndices(res, 'answerSnippet')),
        metaText: `Guide ${item.noteTitle}`,
        route: ['/notes', item.noteSlug],
        fragment: 'interview-qa-bank',
      };
    });

    const exampleHits: SearchHit[] = this.exampleFuse.search(query, { limit: 5 }).map((res) => {
      const item = res.item;
      return {
        id: `ex-${item.slug}`,
        kind: 'example',
        titleHtml: highlightMatches(item.className, findFieldIndices(res, 'className')),
        subtitleHtml: item.summary
          ? highlightMatches(item.summary, findFieldIndices(res, 'summary'))
          : escapeHtml(item.relativePath),
        metaText: item.fileName,
        route: ['/examples', item.slug],
      };
    });

    const noteModuleBySlug = new Map<string, string>();
    for (const n of this.index.notes) {
      noteModuleBySlug.set(n.slug, n.moduleSlug);
    }

    const tagHits: SearchHit[] = this.tagFuse.search(query, { limit: 6 }).map((res) => {
      const item = res.item;
      const firstNoteSlug = item.noteSlugs[0];
      const targetModuleSlug = (firstNoteSlug && noteModuleBySlug.get(firstNoteSlug)) || '01-jvm-internals';
      return {
        id: `tag-${item.tag}`,
        kind: 'tag',
        titleHtml: highlightMatches(item.tag, findFieldIndices(res, 'tag')),
        subtitleHtml: escapeHtml(`${item.count} topic guides tagged`),
        metaText: 'Filter tag',
        route: ['/modules', targetModuleSlug],
        queryParams: { tag: item.tag },
      };
    });

    const flat = [...noteHits, ...questionHits, ...exampleHits, ...tagHits];
    return {
      notes: noteHits,
      questions: questionHits,
      examples: exampleHits,
      tags: tagHits,
      flat,
      totalCount: flat.length,
    };
  }
}
