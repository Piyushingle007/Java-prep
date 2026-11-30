import {
  DifficultyTier,
  NoteMeta,
  NoteSortOption,
  NoteStatusFilter,
} from '../../core/models/study.models';

export interface ModuleFilterCriteria {
  difficulty: DifficultyTier | 'all';
  tag: string;
  status: NoteStatusFilter;
  sort: NoteSortOption;
}

const DIFFICULTY_RANK: Record<DifficultyTier, number> = {
  Core: 1,
  Intermediate: 2,
  Advanced: 3,
  'Expert / Staff': 4,
};

export function normalizeDifficultyParam(raw: string | undefined): DifficultyTier | 'all' {
  if (raw === 'Core' || raw === 'Intermediate' || raw === 'Advanced' || raw === 'Expert / Staff') {
    return raw;
  }
  return 'all';
}

export function normalizeStatusParam(raw: string | undefined): NoteStatusFilter {
  if (raw === 'not-started' || raw === 'done' || raw === 'bookmarked') {
    return raw;
  }
  return 'all';
}

export function normalizeSortParam(raw: string | undefined): NoteSortOption {
  if (raw === 'difficulty' || raw === 'read-time') {
    return raw;
  }
  return 'order';
}

export function filterAndSortModuleNotes(
  notes: readonly NoteMeta[],
  criteria: ModuleFilterCriteria,
  completedSet: ReadonlySet<string>,
  bookmarkedSet: ReadonlySet<string>
): NoteMeta[] {
  const tagLower = criteria.tag && criteria.tag !== 'all' ? criteria.tag.toLowerCase() : null;

  const filtered = notes.filter((note) => {
    if (criteria.difficulty !== 'all' && note.difficultyTier !== criteria.difficulty) {
      return false;
    }
    if (tagLower && !note.tags.some((t) => t.toLowerCase() === tagLower)) {
      return false;
    }
    if (criteria.status === 'done' && !completedSet.has(note.slug)) {
      return false;
    }
    if (criteria.status === 'not-started' && completedSet.has(note.slug)) {
      return false;
    }
    if (criteria.status === 'bookmarked' && !bookmarkedSet.has(note.slug)) {
      return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (criteria.sort === 'difficulty') {
      const diffDelta = DIFFICULTY_RANK[a.difficultyTier] - DIFFICULTY_RANK[b.difficultyTier];
      return diffDelta !== 0 ? diffDelta : a.number - b.number;
    }
    if (criteria.sort === 'read-time') {
      const timeDelta = a.estimatedMinutes - b.estimatedMinutes;
      return timeDelta !== 0 ? timeDelta : a.number - b.number;
    }
    return a.number - b.number;
  });
}
