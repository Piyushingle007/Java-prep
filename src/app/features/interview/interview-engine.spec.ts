import { describe, expect, it } from 'vitest';
import { FlashcardRecord, InterviewQuestion } from '../../core/models/study.models';
import { buildFlashcardDeck, requeueCardInSession } from './interview-engine';

function makeQ(id: string, partial: Partial<InterviewQuestion> = {}): InterviewQuestion {
  return {
    id,
    index: 1,
    source: 'topic',
    noteSlug: '01-jvm',
    noteTitle: 'JVM',
    noteNumber: 1,
    moduleSlug: '01-jvm-internals',
    moduleNumber: '01',
    moduleTitle: 'JVM Internals',
    tier: 'intermediate',
    difficultyTier: 'Intermediate',
    question: `Question ${id}?`,
    spokenHtml: `<p>Answer ${id}</p>`,
    spokenText: `Answer ${id} with plenty of detail`,
    deepDiveHtml: null,
    followUpHtml: null,
    mcqEligible: true,
    ...partial,
  };
}

describe('interview-engine', () => {
  const questions: InterviewQuestion[] = [
    makeQ('q1', { moduleSlug: '01-jvm-internals', difficultyTier: 'Core', source: 'topic' }),
    makeQ('q2', { moduleSlug: '03-collections', difficultyTier: 'Advanced', source: 'topic', noteNumber: 2 }),
    makeQ('q3', { moduleSlug: '03-collections', difficultyTier: 'Expert / Staff', source: 'rapid-fire', noteNumber: 3 }),
  ];

  it('filters by module, rapid-fire flag, difficulty, and weak/starred state', () => {
    const ratings: Record<string, FlashcardRecord> = {
      q2: { rating: 'missed', updatedAt: 1000, missedCount: 1, attempts: 1 },
    };
    const deck = buildFlashcardDeck(
      questions,
      {
        moduleSlugs: ['03-collections'],
        difficulty: 'All',
        includeRapidFire: false,
        weakOrStarredOnly: true,
        limit: 'all',
        shuffle: false,
      },
      new Set<string>(),
      ratings
    );
    expect(deck.map((q) => q.id)).toEqual(['q2']);
  });

  it('requeues a missed card later in session at most once', () => {
    const initial = [...questions];
    const requeued = new Set<string>();
    const first = requeueCardInSession(initial, 0, initial[0], requeued);
    expect(first.requeued).toBe(true);
    expect(first.nextDeck.length).toBe(4);
    expect(first.nextDeck[3].id).toBe('q1');

    requeued.add('q1');
    const second = requeueCardInSession(first.nextDeck, 1, initial[0], requeued);
    expect(second.requeued).toBe(false);
    expect(second.nextDeck.length).toBe(4);
  });
});
