import { describe, expect, it } from 'vitest';
import { NoteMeta } from '../../core/models/study.models';
import { filterAndSortModuleNotes } from './module-filter';

function makeNote(partial: Partial<NoteMeta> & { slug: string; number: number }): NoteMeta {
  return {
    id: partial.slug,
    numberLabel: String(partial.number).padStart(2, '0'),
    moduleSlug: '01-jvm-internals',
    moduleNumber: '01',
    moduleTitle: 'JVM Internals',
    title: `Guide ${partial.number}`,
    topic: 'Topic summary',
    rawDifficulty: 'Core',
    difficultyTier: 'Core',
    estimatedMinutes: 20,
    estimatedLabel: '20 min',
    javaVersions: ['Java 17'],
    tags: ['JVM'],
    wordCount: 3000,
    questionCount: 10,
    puzzleCount: 2,
    mermaidCount: 1,
    exampleIds: [],
    video: null,
    headings: [],
    prevSlug: null,
    nextSlug: null,
    ...partial,
  };
}

describe('filterAndSortModuleNotes', () => {
  const sample: NoteMeta[] = [
    makeNote({ slug: '01-arch', number: 1, difficultyTier: 'Core', estimatedMinutes: 25, tags: ['Java 8', 'JVM'] }),
    makeNote({ slug: '02-class', number: 2, difficultyTier: 'Expert / Staff', estimatedMinutes: 40, tags: ['Java 21', 'ClassLoader'] }),
    makeNote({ slug: '03-mem', number: 3, difficultyTier: 'Intermediate', estimatedMinutes: 15, tags: ['Java 17', 'JVM'] }),
  ];

  const completed = new Set(['01-arch']);
  const bookmarked = new Set(['02-class']);

  it('filters by difficulty, tag (case-insensitive), and status', () => {
    const byTag = filterAndSortModuleNotes(
      sample,
      { difficulty: 'all', tag: 'jvm', status: 'not-started', sort: 'order' },
      completed,
      bookmarked
    );
    expect(byTag.map((n) => n.slug)).toEqual(['03-mem']);

    const byBookmark = filterAndSortModuleNotes(
      sample,
      { difficulty: 'Expert / Staff', tag: 'all', status: 'bookmarked', sort: 'order' },
      completed,
      bookmarked
    );
    expect(byBookmark.map((n) => n.slug)).toEqual(['02-class']);
  });

  it('sorts by difficulty and read time stably', () => {
    const byDiff = filterAndSortModuleNotes(
      sample,
      { difficulty: 'all', tag: 'all', status: 'all', sort: 'difficulty' },
      completed,
      bookmarked
    );
    expect(byDiff.map((n) => n.slug)).toEqual(['01-arch', '03-mem', '02-class']);

    const byTime = filterAndSortModuleNotes(
      sample,
      { difficulty: 'all', tag: 'all', status: 'all', sort: 'read-time' },
      completed,
      bookmarked
    );
    expect(byTime.map((n) => n.slug)).toEqual(['03-mem', '01-arch', '02-class']);
  });
});
