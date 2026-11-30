import { describe, expect, it } from 'vitest';
import { InterviewQuestion } from '../../core/models/study.models';
import { buildQuizQuestions, formatConciseOptionText } from './quiz-engine';

function makeEligibleQ(idx: number, moduleSlug: string): InterviewQuestion {
  return {
    id: `q-${moduleSlug}-${idx}`,
    index: idx,
    source: 'topic',
    noteSlug: `${idx}-guide`,
    noteTitle: `Guide ${idx}`,
    noteNumber: idx,
    moduleSlug,
    moduleNumber: moduleSlug.slice(0, 2),
    moduleTitle: `Module ${moduleSlug}`,
    tier: 'intermediate',
    difficultyTier: 'Advanced',
    question: `How does mechanism ${idx} work in ${moduleSlug}?`,
    spokenHtml: `<p>Mechanism ${idx} uses unique behavior number ${idx} for correctness.</p>`,
    spokenText: `Mechanism ${idx} uses unique behavior number ${idx} for correctness and memory safety.`,
    deepDiveHtml: null,
    followUpHtml: null,
    mcqEligible: true,
  };
}

describe('quiz-engine', () => {
  it('truncates long answers at sentence/word boundaries cleanly', () => {
    const long =
      'HashMap computes a spread hash across upper bits and stores entries inside bucket arrays. Once a bucket reaches eight nodes and capacity exceeds sixty four it treeifies. Extra words beyond the 175 character limit should end cleanly.';
    const concise = formatConciseOptionText(long);
    expect(concise.length).toBeLessThanOrEqual(175);
    expect(concise.endsWith('.')).toBe(true);
  });

  it('builds strictly mcqEligible 4-option questions without duplicate options', () => {
    const pool: InterviewQuestion[] = [
      makeEligibleQ(1, '03-collections'),
      makeEligibleQ(2, '03-collections'),
      makeEligibleQ(3, '03-collections'),
      makeEligibleQ(4, '03-collections'),
      {
        ...makeEligibleQ(5, '03-collections'),
        mcqEligible: false,
        source: 'behavioral',
      },
      makeEligibleQ(6, '05-concurrency'),
    ];

    const quiz = buildQuizQuestions(
      pool,
      { moduleSlugs: ['03-collections'], difficulty: 'All', count: 5 },
      42
    );

    expect(quiz.length).toBe(4);
    for (const item of quiz) {
      expect(item.question.mcqEligible).toBe(true);
      expect(item.options.length).toBe(4);
      const texts = item.options.map((o) => o.text);
      expect(new Set(texts).size).toBe(4);
      expect(item.options.filter((o) => o.isCorrect).length).toBe(1);
    }
  });
});
