import { describe, it, expect, beforeEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import {
  STORAGE_KEY,
  StudyStoreService,
  createDefaultState,
  formatLocalDateKey,
  migrateAndSanitizeState,
} from './study-store.service';
import { InterviewQuestion, ModuleSummary, NoteMeta } from '../models/study.models';

describe('StudyStoreService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
  });

  it('recovers gracefully from corrupted localStorage JSON', () => {
    localStorage.setItem(STORAGE_KEY, '{broken_json:::');
    const store = TestBed.inject(StudyStoreService);
    expect(store.completedCount()).toBe(0);
    expect(store.settings().theme).toBe('system');
    expect(store.settings().accent).toBe('teal');
  });

  it('sanitizes partial or legacy state schemas safely', () => {
    const migrated = migrateAndSanitizeState({
      schemaVersion: 0,
      completedNotes: { '01-jvm': 1000, invalid: 'bad' },
      noteScrollPositions: { '01-jvm': 150, '02-cl': -20 },
      settings: { theme: 'neon', accent: 'indigo', fontSize: 'large' },
    });
    expect(migrated.schemaVersion).toBe(1);
    expect(migrated.completedNotes['01-jvm']).toBe(1000);
    expect(migrated.completedNotes['invalid']).toBeUndefined();
    expect(migrated.noteScrollPositions['01-jvm']).toBe(100);
    expect(migrated.noteScrollPositions['02-cl']).toBe(0);
    expect(migrated.settings.theme).toBe('system');
    expect(migrated.settings.accent).toBe('indigo');
    expect(migrated.settings.fontSize).toBe('large');
  });

  it('persists completion, bookmarks, scroll positions, and computes 7-day due notes', () => {
    const store = TestBed.inject(StudyStoreService);
    store.toggleComplete('01-jvm-architecture-and-runtime');
    store.toggleBookmark('30-hashmap-internals');
    store.updateNoteProgress('30-hashmap-internals', 64);

    expect(store.isCompleted('01-jvm-architecture-and-runtime')).toBe(true);
    expect(store.bookmarkedSet().has('30-hashmap-internals')).toBe(true);
    expect(store.getSavedScrollPct('30-hashmap-internals')).toBe(64);
    expect(store.streaks().current).toBeGreaterThanOrEqual(1);

    const eightDaysAgo = Date.now() - 8 * 86_400_000;
    const ok = store.importStateJson(
      JSON.stringify({
        ...createDefaultState(),
        completedNotes: {
          '01-jvm-architecture-and-runtime': eightDaysAgo,
          '30-hashmap-internals': Date.now(),
        },
      })
    );
    expect(ok.ok).toBe(true);

    const mockNotes: NoteMeta[] = [
      {
        id: '01-jvm-architecture-and-runtime',
        number: 1,
        numberLabel: '01',
        slug: '01-jvm-architecture-and-runtime',
        moduleSlug: '01-jvm-internals',
        moduleNumber: '01',
        moduleTitle: 'JVM Internals',
        title: 'JVM Architecture',
        topic: 'JVM',
        rawDifficulty: 'Core',
        difficultyTier: 'Core',
        estimatedMinutes: 45,
        estimatedLabel: '45 min',
        javaVersions: ['Java 21'],
        tags: ['Java 21'],
        wordCount: 5000,
        questionCount: 15,
        puzzleCount: 5,
        mermaidCount: 2,
        exampleIds: [],
        video: null,
        headings: [],
        prevSlug: null,
        nextSlug: '30-hashmap-internals',
      },
      {
        id: '30-hashmap-internals',
        number: 30,
        numberLabel: '30',
        slug: '30-hashmap-internals',
        moduleSlug: '03-collections',
        moduleNumber: '03',
        moduleTitle: 'Collections',
        title: 'HashMap Internals',
        topic: 'HashMap',
        rawDifficulty: 'Advanced',
        difficultyTier: 'Advanced',
        estimatedMinutes: 45,
        estimatedLabel: '45 min',
        javaVersions: ['Java 21'],
        tags: ['Java 21'],
        wordCount: 4000,
        questionCount: 15,
        puzzleCount: 5,
        mermaidCount: 2,
        exampleIds: [],
        video: null,
        headings: [],
        prevSlug: '01-jvm-architecture-and-runtime',
        nextSlug: null,
      },
    ];

    const due = store.getNotesDueForRevision(mockNotes);
    expect(due.map((n) => n.slug)).toEqual(['01-jvm-architecture-and-runtime']);
  });

  it('ranks weakest modules by missed and unsure flashcard ratings and rejects invalid imports', () => {
    const store = TestBed.inject(StudyStoreService);
    const modules: ModuleSummary[] = [
      { id: '01', number: '01', slug: '01-jvm-internals', title: 'JVM', shortTitle: 'JVM', description: '', guideSlugs: [], noteCount: 9, estimatedMinutes: 400, totalQuestions: 100 },
      { id: '03', number: '03', slug: '03-collections', title: 'Collections', shortTitle: 'Collections', description: '', guideSlugs: [], noteCount: 8, estimatedMinutes: 350, totalQuestions: 100 },
    ];
    const questions: InterviewQuestion[] = [
      { id: 'q1', index: 1, source: 'topic', noteSlug: '01', noteTitle: 'JVM', noteNumber: 1, moduleSlug: '01-jvm-internals', moduleNumber: '01', moduleTitle: 'JVM', tier: 'warm-up', difficultyTier: 'Core', question: 'Q1', spokenHtml: '', spokenText: 'A1', deepDiveHtml: null, followUpHtml: null, mcqEligible: true },
      { id: 'q2', index: 2, source: 'topic', noteSlug: '30', noteTitle: 'HM', noteNumber: 30, moduleSlug: '03-collections', moduleNumber: '03', moduleTitle: 'Collections', tier: 'intermediate', difficultyTier: 'Advanced', question: 'Q2', spokenHtml: '', spokenText: 'A2', deepDiveHtml: null, followUpHtml: null, mcqEligible: true },
      { id: 'q3', index: 3, source: 'topic', noteSlug: '30', noteTitle: 'HM', noteNumber: 30, moduleSlug: '03-collections', moduleNumber: '03', moduleTitle: 'Collections', tier: 'senior-staff', difficultyTier: 'Advanced', question: 'Q3', spokenHtml: '', spokenText: 'A3', deepDiveHtml: null, followUpHtml: null, mcqEligible: true },
    ];

    store.recordFlashcardRating('q1', 'unsure');
    store.recordFlashcardRating('q2', 'missed');
    store.recordFlashcardRating('q3', 'missed');

    const weakest = store.getWeakestModules(modules, questions);
    expect(weakest[0].module.slug).toBe('03-collections');
    expect(weakest[0].missedCount).toBe(2);
    expect(weakest[1].module.slug).toBe('01-jvm-internals');

    const badImport = store.importStateJson('{"hello":"world"}');
    expect(badImport.ok).toBe(false);

    const todayKey = formatLocalDateKey(new Date());
    expect(store.dailyActivity()[todayKey]).toBeGreaterThanOrEqual(3);
  });

  it('saves, applies, persists, and deletes custom 60-30-10 hex themes', () => {
    const store = TestBed.inject(StudyStoreService);
    const saved = store.saveCustomTheme({
      name: 'Obsidian Cyan',
      primaryHex: '#131920',
      secondaryHex: '#1d2633',
      accentHex: '#38bdf8',
    });

    expect(store.customThemes().length).toBe(1);
    expect(store.activeCustomTheme()?.id).toBe(saved.id);
    expect(store.effectiveIsDark()).toBe(true);

    // Edit existing custom theme in place
    store.saveCustomTheme({
      id: saved.id,
      name: 'Warm Daylight',
      primaryHex: '#f5f0e6',
      secondaryHex: '#fbf8f2',
      accentHex: '#9e4720',
    });
    expect(store.customThemes().length).toBe(1);
    expect(store.activeCustomTheme()?.name).toBe('Warm Daylight');
    expect(store.effectiveIsDark()).toBe(false);

    // Export & restore preserves custom themes while resetAllProgress keeps them
    const snapshot = store.exportStateJson();
    store.deleteCustomTheme(saved.id);
    expect(store.customThemes().length).toBe(0);
    expect(store.activeCustomTheme()).toBeNull();

    const imported = store.importStateJson(snapshot);
    expect(imported.ok).toBe(true);
    expect(store.customThemes().length).toBe(1);
    expect(store.activeCustomTheme()?.name).toBe('Warm Daylight');

    store.resetAllProgress();
    expect(store.customThemes().length).toBe(1);
  });
});
