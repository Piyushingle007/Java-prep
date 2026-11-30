import { describe, expect, it } from 'vitest';
import { SearchIndexBundle } from '../../../core/models/study.models';
import { highlightMatches, StudySearchEngine } from './search-engine';

const MOCK_INDEX: SearchIndexBundle = {
  notes: [
    {
      slug: '30-hashmap-internals',
      number: 30,
      title: 'HashMap and ConcurrentHashMap Internals',
      moduleSlug: '03-collections-and-generics',
      moduleNumber: '03',
      moduleTitle: 'Collections and Generics',
      difficultyTier: 'Advanced',
      tags: ['Java 8', 'Collections', 'Hashing'],
      headingsText: 'Treeification CAS buckets resize',
      termsText: 'bucket load factor red-black tree',
      snippet: 'Deep dive into bucket hashing, Java 8 treeification threshold, and Java 8 CHM CAS.',
    },
    {
      slug: '45-virtual-threads',
      number: 45,
      title: 'Virtual Threads and Structured Concurrency',
      moduleSlug: '05-concurrency',
      moduleNumber: '05',
      moduleTitle: 'Concurrency and Multithreading',
      difficultyTier: 'Expert / Staff',
      tags: ['Java 21', 'Project Loom', 'Pinning'],
      headingsText: 'Continuation carrier threads synchronized pinning',
      termsText: 'carrier pool mounted unmounted',
      snippet: 'How Project Loom mounts virtual threads onto ForkJoinPool carrier threads.',
    },
  ],
  questions: [
    {
      id: 'q-hashmap-tree',
      question: 'When does HashMap convert a bucket list to a balanced tree?',
      answerSnippet: 'At TREEIFY_THRESHOLD = 8 once table capacity is at least 64.',
      noteSlug: '30-hashmap-internals',
      noteTitle: 'HashMap and ConcurrentHashMap Internals',
      moduleSlug: '03-collections-and-generics',
      moduleNumber: '03',
      difficultyTier: 'Advanced',
      source: 'topic',
    },
  ],
  examples: [
    {
      id: 'ex-hashmap-collision',
      slug: 'HashMapCollisionDemo',
      className: 'HashMapCollisionDemo',
      fileName: 'HashMapCollisionDemo.java',
      relativePath: 'examples/collections/HashMapCollisionDemo.java',
      noteSlug: '30-hashmap-internals',
      noteTitle: 'HashMap and ConcurrentHashMap Internals',
      moduleSlug: '03-collections-and-generics',
      summary: 'Demonstrates colliding keys triggering Java 8 tree bin conversion.',
    },
  ],
  tags: [
    {
      tag: 'Project Loom',
      count: 2,
      noteSlugs: ['45-virtual-threads'],
    },
    {
      tag: 'Java 21',
      count: 14,
      noteSlugs: ['45-virtual-threads'],
    },
  ],
};

describe('StudySearchEngine & highlightMatches', () => {
  it('escapes HTML payloads when highlighting matches', () => {
    const out = highlightMatches('<script>HashMap</script>', [[8, 14]]);
    expect(out).toBe('&lt;script&gt;<mark class="search-mark">HashMap</mark>&lt;/script&gt;');
    expect(out).not.toContain('<script>');
  });

  it('returns empty groups for whitespace-only query', () => {
    const engine = new StudySearchEngine(MOCK_INDEX);
    const res = engine.search('   ');
    expect(res.totalCount).toBe(0);
    expect(res.flat).toEqual([]);
  });

  it('matches across notes, questions, examples, and tags in flat order', () => {
    const engine = new StudySearchEngine(MOCK_INDEX);
    const res = engine.search('HashMap');
    expect(res.notes.length).toBe(1);
    expect(res.notes[0].route).toEqual(['/notes', '30-hashmap-internals']);
    expect(res.questions.length).toBe(1);
    expect(res.questions[0].fragment).toBe('interview-qa-bank');
    expect(res.examples.length).toBe(1);
    expect(res.examples[0].route).toEqual(['/examples', 'HashMapCollisionDemo']);
    expect(res.flat.length).toBe(res.totalCount);

    const loomRes = engine.search('Project Loom');
    expect(loomRes.tags[0].queryParams).toEqual({ tag: 'Project Loom' });
    expect(loomRes.tags[0].route).toEqual(['/modules', '05-concurrency']);
  });
});
