import { DifficultyTier, InterviewQuestion } from '../../core/models/study.models';

export interface QuizConfig {
  moduleSlugs: string[];
  difficulty: DifficultyTier | 'All';
  count: 5 | 10 | 20;
}

export interface QuizOption {
  id: string;
  text: string;
  isCorrect: boolean;
}

export interface QuizQuestionItem {
  question: InterviewQuestion;
  options: QuizOption[];
  correctOptionId: string;
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makePrng(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function formatConciseOptionText(raw: string): string {
  const cleaned = raw
    .replace(/\s+/g, ' ')
    .replace(/```[\s\S]*?```/g, '')
    .trim();
  if (cleaned.length <= 175) return cleaned;
  const slice = cleaned.slice(0, 175);
  const sentenceEnd = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('; '));
  if (sentenceEnd >= 80) {
    return slice.slice(0, sentenceEnd + 1);
  }
  const wordBoundary = slice.lastIndexOf(' ');
  return `${slice.slice(0, wordBoundary > 60 ? wordBoundary : 172)}...`;
}

export function buildQuizQuestions(
  allQuestions: readonly InterviewQuestion[],
  config: QuizConfig,
  seedOffset = Date.now()
): QuizQuestionItem[] {
  const eligible = allQuestions.filter((q) => q.mcqEligible && q.spokenText.trim().length >= 12);
  const modSet = new Set(config.moduleSlugs);

  const filtered = eligible.filter((q) => {
    if (modSet.size > 0 && !modSet.has(q.moduleSlug)) return false;
    if (config.difficulty !== 'All' && q.difficultyTier !== config.difficulty) return false;
    return true;
  });

  if (filtered.length === 0) return [];

  const rng = makePrng(seedOffset ^ hashSeed(`${config.moduleSlugs.join(',')}:${config.difficulty}`));
  const shuffledPool = [...filtered];
  for (let i = shuffledPool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledPool[i], shuffledPool[j]] = [shuffledPool[j], shuffledPool[i]];
  }

  const chosen = shuffledPool.slice(0, Math.min(config.count, shuffledPool.length));

  return chosen.map((q, qIdx) => {
    const correctText = formatConciseOptionText(q.spokenText);
    const seenNormalized = new Set<string>([correctText.toLowerCase()]);
    const targetLen = correctText.length;

    const sameModule = eligible.filter(
      (cand) => cand.id !== q.id && cand.moduleSlug === q.moduleSlug
    );
    const sameTier = eligible.filter(
      (cand) => cand.id !== q.id && cand.moduleSlug !== q.moduleSlug && cand.difficultyTier === q.difficultyTier
    );
    const restPool = eligible.filter(
      (cand) => cand.id !== q.id && cand.moduleSlug !== q.moduleSlug && cand.difficultyTier !== q.difficultyTier
    );

    const sortByCloserLength = (arr: InterviewQuestion[]) =>
      [...arr].sort(
        (a, b) =>
          Math.abs(formatConciseOptionText(a.spokenText).length - targetLen) -
          Math.abs(formatConciseOptionText(b.spokenText).length - targetLen)
      );

    const distractorCandidates = [
      ...sortByCloserLength(sameModule),
      ...sortByCloserLength(sameTier),
      ...restPool,
    ];

    const distractors: string[] = [];
    for (const cand of distractorCandidates) {
      if (distractors.length >= 3) break;
      const candidateText = formatConciseOptionText(cand.spokenText);
      const norm = candidateText.toLowerCase();
      if (!candidateText || seenNormalized.has(norm)) continue;
      seenNormalized.add(norm);
      distractors.push(candidateText);
    }

    const rawOptions: QuizOption[] = [
      { id: `${q.id}-opt-c`, text: correctText, isCorrect: true },
      ...distractors.map((txt, dIdx) => ({
        id: `${q.id}-opt-d${dIdx}`,
        text: txt,
        isCorrect: false,
      })),
    ];

    const optRng = makePrng(hashSeed(q.id) ^ (seedOffset + qIdx));
    for (let i = rawOptions.length - 1; i > 0; i--) {
      const j = Math.floor(optRng() * (i + 1));
      [rawOptions[i], rawOptions[j]] = [rawOptions[j], rawOptions[i]];
    }

    return {
      question: q,
      options: rawOptions,
      correctOptionId: `${q.id}-opt-c`,
    };
  });
}
