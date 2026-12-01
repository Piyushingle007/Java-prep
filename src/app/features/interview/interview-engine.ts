import {
  DifficultyTier,
  FlashcardRecord,
  InterviewQuestion,
} from '../../core/models/study.models';

export interface FlashcardSessionConfig {
  moduleSlugs: string[];
  difficulty: DifficultyTier | 'All';
  includeRapidFire: boolean;
  weakOrStarredOnly: boolean;
  limit: 10 | 25 | 'all';
  shuffle: boolean;
}

function matchesFlashcardConfig(
  q: InterviewQuestion,
  modSet: ReadonlySet<string>,
  config: Pick<FlashcardSessionConfig, 'includeRapidFire' | 'difficulty' | 'weakOrStarredOnly'>,
  starredIds: ReadonlySet<string>,
  ratings: Readonly<Record<string, FlashcardRecord>>
): boolean {
  if (modSet.size > 0 && !modSet.has(q.moduleSlug)) return false;
  if (!config.includeRapidFire && q.source === 'rapid-fire') return false;
  if (config.difficulty !== 'All' && q.difficultyTier !== config.difficulty) return false;
  if (config.weakOrStarredOnly) {
    const rec = ratings[q.id];
    const isWeak = rec?.rating === 'missed' || rec?.rating === 'unsure';
    if (!starredIds.has(q.id) && !isWeak) return false;
  }
  return true;
}

export function countMatchingFlashcards(
  allQuestions: readonly InterviewQuestion[],
  config: Pick<FlashcardSessionConfig, 'moduleSlugs' | 'includeRapidFire' | 'difficulty' | 'weakOrStarredOnly'>,
  starredIds: ReadonlySet<string>,
  ratings: Readonly<Record<string, FlashcardRecord>>
): number {
  const modSet = new Set(config.moduleSlugs);
  let count = 0;
  for (const q of allQuestions) {
    if (matchesFlashcardConfig(q, modSet, config, starredIds, ratings)) {
      count++;
    }
  }
  return count;
}

export function buildFlashcardDeck(
  allQuestions: readonly InterviewQuestion[],
  config: FlashcardSessionConfig,
  starredIds: ReadonlySet<string>,
  ratings: Readonly<Record<string, FlashcardRecord>>,
  rng: () => number = Math.random
): InterviewQuestion[] {
  const modSet = new Set(config.moduleSlugs);

  let pool = allQuestions.filter((q) =>
    matchesFlashcardConfig(q, modSet, config, starredIds, ratings)
  );

  if (config.shuffle) {
    const arr = [...pool];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    pool = arr;
  } else {
    pool = [...pool].sort((a, b) => {
      const aWeak = ratings[a.id]?.rating === 'missed' ? 0 : ratings[a.id]?.rating === 'unsure' ? 1 : 2;
      const bWeak = ratings[b.id]?.rating === 'missed' ? 0 : ratings[b.id]?.rating === 'unsure' ? 1 : 2;
      if (aWeak !== bWeak) return aWeak - bWeak;
      return a.noteNumber - b.noteNumber || a.index - b.index;
    });
  }

  if (config.limit === 'all') return pool;
  return pool.slice(0, config.limit);
}

export function requeueCardInSession(
  deck: readonly InterviewQuestion[],
  currentIndex: number,
  card: InterviewQuestion,
  alreadyRequeuedIds: ReadonlySet<string>
): { nextDeck: InterviewQuestion[]; requeued: boolean } {
  if (alreadyRequeuedIds.has(card.id)) {
    return { nextDeck: [...deck], requeued: false };
  }
  const nextDeck = [...deck];
  const insertAt = Math.min(nextDeck.length, currentIndex + 4);
  nextDeck.splice(insertAt, 0, card);
  return { nextDeck, requeued: true };
}
