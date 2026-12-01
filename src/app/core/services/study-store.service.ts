import { Injectable, computed, effect, signal } from '@angular/core';
import {
  AccentPaletteId,
  CustomHexTheme,
  FlashcardRating,
  FontSizeScale,
  InterviewQuestion,
  ModuleSummary,
  NoteMeta,
  QuizAttempt,
  StudyPersistedState,
  StudySettings,
  ThemeMode,
} from '../models/study.models';
import {
  CUSTOM_THEME_VAR_NAMES,
  deriveThemeTokens,
  normalizeHex,
} from '../utils/theme-color';

export const STORAGE_KEY = 'java_interview_studio_state_v1';
export const CURRENT_SCHEMA_VERSION = 1;

const VALID_THEMES: readonly ThemeMode[] = ['system', 'light', 'dark'];
const VALID_ACCENTS: readonly AccentPaletteId[] = ['teal', 'indigo', 'cobalt', 'emerald', 'amber', 'plum'];
const VALID_FONT_SIZES: readonly FontSizeScale[] = ['compact', 'comfortable', 'large'];

export function createDefaultState(): StudyPersistedState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    completedNotes: {},
    bookmarks: [],
    starredQuestions: [],
    pinnedExamples: [],
    lastRead: null,
    noteScrollPositions: {},
    flashcardRatings: {},
    quizHistory: [],
    dailyActivity: {},
    studyPlanCompleted: {},
    checklistCompleted: {},
    recentSearches: [],
    customThemes: [],
    settings: {
      theme: 'system',
      accent: 'teal',
      activeCustomThemeId: null,
      fontSize: 'comfortable',
      showLineNumbers: true,
      reduceMotion: false,
    },
  };
}

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function migrateAndSanitizeState(raw: unknown): StudyPersistedState {
  const base = createDefaultState();
  if (!isPlainObject(raw)) return base;

  const completedNotes: Record<string, number> = {};
  if (isPlainObject(raw['completedNotes'])) {
    for (const [k, v] of Object.entries(raw['completedNotes'])) {
      if (typeof v === 'number' && Number.isFinite(v)) completedNotes[k] = v;
    }
  }

  const noteScrollPositions: Record<string, number> = {};
  if (isPlainObject(raw['noteScrollPositions'])) {
    for (const [k, v] of Object.entries(raw['noteScrollPositions'])) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        noteScrollPositions[k] = Math.max(0, Math.min(100, v));
      }
    }
  }

  const flashcardRatings: StudyPersistedState['flashcardRatings'] = {};
  if (isPlainObject(raw['flashcardRatings'])) {
    for (const [k, v] of Object.entries(raw['flashcardRatings'])) {
      if (
        isPlainObject(v) &&
        (v['rating'] === 'missed' || v['rating'] === 'unsure' || v['rating'] === 'got-it')
      ) {
        flashcardRatings[k] = {
          rating: v['rating'],
          updatedAt: typeof v['updatedAt'] === 'number' ? v['updatedAt'] : Date.now(),
          missedCount: typeof v['missedCount'] === 'number' ? v['missedCount'] : 0,
          attempts: typeof v['attempts'] === 'number' ? v['attempts'] : 1,
        };
      }
    }
  }

  const dailyActivity: Record<string, number> = {};
  if (isPlainObject(raw['dailyActivity'])) {
    for (const [k, v] of Object.entries(raw['dailyActivity'])) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        dailyActivity[k] = Math.floor(v);
      }
    }
  }

  const studyPlanCompleted: Record<string, boolean> = {};
  if (isPlainObject(raw['studyPlanCompleted'])) {
    for (const [k, v] of Object.entries(raw['studyPlanCompleted'])) {
      if (typeof v === 'boolean') studyPlanCompleted[k] = v;
    }
  }

  const checklistCompleted: Record<string, boolean> = {};
  if (isPlainObject(raw['checklistCompleted'])) {
    for (const [k, v] of Object.entries(raw['checklistCompleted'])) {
      if (typeof v === 'boolean') checklistCompleted[k] = v;
    }
  }

  const customThemes: CustomHexTheme[] = [];
  const seenThemeIds = new Set<string>();
  if (Array.isArray(raw['customThemes'])) {
    for (const item of raw['customThemes']) {
      if (!isPlainObject(item)) continue;
      const id = typeof item['id'] === 'string' ? item['id'].trim() : '';
      const name = typeof item['name'] === 'string' ? item['name'].trim().slice(0, 48) : '';
      const primaryHex = typeof item['primaryHex'] === 'string' ? normalizeHex(item['primaryHex']) : null;
      const secondaryHex =
        typeof item['secondaryHex'] === 'string' ? normalizeHex(item['secondaryHex']) : null;
      const accentHex = typeof item['accentHex'] === 'string' ? normalizeHex(item['accentHex']) : null;
      if (!id || !name || !primaryHex || !secondaryHex || !accentHex || seenThemeIds.has(id)) {
        continue;
      }
      seenThemeIds.add(id);
      customThemes.push({
        id,
        name,
        primaryHex,
        secondaryHex,
        accentHex,
        createdAt: typeof item['createdAt'] === 'number' ? item['createdAt'] : Date.now(),
        updatedAt: typeof item['updatedAt'] === 'number' ? item['updatedAt'] : Date.now(),
      });
    }
  }

  const rawSettings = isPlainObject(raw['settings']) ? raw['settings'] : {};
  const theme = VALID_THEMES.includes(rawSettings['theme'] as ThemeMode)
    ? (rawSettings['theme'] as ThemeMode)
    : base.settings.theme;
  const accent = VALID_ACCENTS.includes(rawSettings['accent'] as AccentPaletteId)
    ? (rawSettings['accent'] as AccentPaletteId)
    : base.settings.accent;
  const rawActiveCustom =
    typeof rawSettings['activeCustomThemeId'] === 'string'
      ? rawSettings['activeCustomThemeId']
      : null;
  const activeCustomThemeId =
    rawActiveCustom && seenThemeIds.has(rawActiveCustom) ? rawActiveCustom : null;
  const fontSize = VALID_FONT_SIZES.includes(rawSettings['fontSize'] as FontSizeScale)
    ? (rawSettings['fontSize'] as FontSizeScale)
    : base.settings.fontSize;

  let lastRead: StudyPersistedState['lastRead'] = null;
  if (isPlainObject(raw['lastRead']) && typeof raw['lastRead']['slug'] === 'string') {
    lastRead = {
      slug: raw['lastRead']['slug'],
      scrollPct:
        typeof raw['lastRead']['scrollPct'] === 'number'
          ? Math.max(0, Math.min(100, raw['lastRead']['scrollPct']))
          : 0,
      updatedAt:
        typeof raw['lastRead']['updatedAt'] === 'number' ? raw['lastRead']['updatedAt'] : Date.now(),
    };
  }

  const stringArray = (val: unknown): string[] =>
    Array.isArray(val) ? [...new Set(val.filter((x): x is string => typeof x === 'string'))] : [];

  const quizHistory: QuizAttempt[] = Array.isArray(raw['quizHistory'])
    ? raw['quizHistory'].filter(
        (a): a is QuizAttempt =>
          isPlainObject(a) &&
          typeof a['id'] === 'string' &&
          typeof a['total'] === 'number' &&
          typeof a['correct'] === 'number'
      )
    : [];

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    completedNotes,
    bookmarks: stringArray(raw['bookmarks']),
    starredQuestions: stringArray(raw['starredQuestions']),
    pinnedExamples: stringArray(raw['pinnedExamples']),
    lastRead,
    noteScrollPositions,
    flashcardRatings,
    quizHistory: quizHistory.slice(0, 50),
    dailyActivity,
    studyPlanCompleted,
    checklistCompleted,
    recentSearches: stringArray(raw['recentSearches']).slice(0, 8),
    customThemes,
    settings: {
      theme,
      accent,
      activeCustomThemeId,
      fontSize,
      showLineNumbers:
        typeof rawSettings['showLineNumbers'] === 'boolean'
          ? rawSettings['showLineNumbers']
          : base.settings.showLineNumbers,
      reduceMotion:
        typeof rawSettings['reduceMotion'] === 'boolean'
          ? rawSettings['reduceMotion']
          : base.settings.reduceMotion,
    },
  };
}

export interface HeatmapDayCell {
  date: string;
  label: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface WeakModuleStat {
  module: ModuleSummary;
  missedCount: number;
  unsureCount: number;
  weakScore: number;
}

@Injectable({ providedIn: 'root' })
export class StudyStoreService {
  private readonly _state = signal<StudyPersistedState>(this.loadFromStorage());

  readonly state = this._state.asReadonly();
  readonly settings = computed(() => this._state().settings);
  readonly completedNotes = computed(() => this._state().completedNotes);
  readonly completedCount = computed(() => Object.keys(this._state().completedNotes).length);
  readonly bookmarks = computed(() => this._state().bookmarks);
  readonly starredQuestions = computed(() => this._state().starredQuestions);
  readonly pinnedExamples = computed(() => this._state().pinnedExamples);
  readonly lastRead = computed(() => this._state().lastRead);
  readonly flashcardRatings = computed(() => this._state().flashcardRatings);
  readonly quizHistory = computed(() => this._state().quizHistory);
  readonly dailyActivity = computed(() => this._state().dailyActivity);
  readonly studyPlanCompleted = computed(() => this._state().studyPlanCompleted);
  readonly checklistCompleted = computed(() => this._state().checklistCompleted);
  readonly recentSearches = computed(() => this._state().recentSearches);
  readonly customThemes = computed(() => this._state().customThemes);
  readonly activeCustomTheme = computed(() => {
    const id = this._state().settings.activeCustomThemeId;
    if (!id) return null;
    return this._state().customThemes.find((t) => t.id === id) ?? null;
  });
  readonly effectiveIsDark = computed(() => {
    const custom = this.activeCustomTheme();
    if (custom) {
      return deriveThemeTokens(custom).isDark;
    }
    const mode = this._state().settings.theme;
    if (mode === 'dark') return true;
    if (mode === 'light') return false;
    return typeof window !== 'undefined'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false;
  });

  readonly bookmarkedSet = computed(() => new Set(this._state().bookmarks));
  readonly starredSet = computed(() => new Set(this._state().starredQuestions));
  readonly pinnedExampleSet = computed(() => new Set(this._state().pinnedExamples));

  readonly streaks = computed(() => {
    const activity = this._state().dailyActivity;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let current = 0;
    const cursor = new Date(today);
    const todayKey = formatLocalDateKey(cursor);
    if ((activity[todayKey] ?? 0) === 0) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while ((activity[formatLocalDateKey(cursor)] ?? 0) > 0) {
      current++;
      cursor.setDate(cursor.getDate() - 1);
    }

    // Longest streak across recorded keys
    const activeDates = Object.entries(activity)
      .filter(([, count]) => count > 0)
      .map(([d]) => d)
      .sort();
    let longest = current;
    let run = 0;
    let prevDate: Date | null = null;
    for (const dStr of activeDates) {
      const [y, m, d] = dStr.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      if (prevDate) {
        const diffDays = Math.round((dt.getTime() - prevDate.getTime()) / 86_400_000);
        run = diffDays === 1 ? run + 1 : 1;
      } else {
        run = 1;
      }
      if (run > longest) longest = run;
      prevDate = dt;
    }
    return { current, longest };
  });

  readonly heatmapDays = computed<HeatmapDayCell[]>(() => {
    const activity = this._state().dailyActivity;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days: HeatmapDayCell[] = [];
    const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
    for (let offset = 83; offset >= 0; offset--) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - offset);
      const key = formatLocalDateKey(dt);
      const count = activity[key] ?? 0;
      const level: 0 | 1 | 2 | 3 | 4 =
        count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 10 ? 3 : 4;
      days.push({
        date: key,
        label: fmt.format(dt),
        count,
        level,
      });
    }
    return days;
  });

  constructor() {
    effect(() => {
      this.applyDocumentPreferences(this.settings(), this.customThemes());
    });
  }

  private loadFromStorage(): StudyPersistedState {
    try {
      if (typeof localStorage === 'undefined') return createDefaultState();
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      return migrateAndSanitizeState(JSON.parse(raw));
    } catch {
      return createDefaultState();
    }
  }

  private saveToStorage(state: StudyPersistedState): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch {
      // Ignore quota errors gracefully
    }
  }

  private applyDocumentPreferences(
    settings: StudySettings,
    customThemes: readonly CustomHexTheme[]
  ): void {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const activeCustom = settings.activeCustomThemeId
      ? customThemes.find((t) => t.id === settings.activeCustomThemeId) ?? null
      : null;

    if (activeCustom) {
      const derived = deriveThemeTokens(activeCustom);
      for (const [prop, val] of Object.entries(derived.vars)) {
        root.style.setProperty(prop, val);
      }
      root.dataset['mode'] = derived.isDark ? 'dark' : 'light';
      root.dataset['theme'] = 'custom';
    } else {
      for (const prop of CUSTOM_THEME_VAR_NAMES) {
        root.style.removeProperty(prop);
      }
      if (settings.theme === 'system') {
        delete root.dataset['mode'];
      } else {
        root.dataset['mode'] = settings.theme;
      }
      root.dataset['theme'] = settings.accent;
    }

    root.dataset['fontSize'] = settings.fontSize;
    if (settings.reduceMotion) {
      root.dataset['reduceMotion'] = 'true';
    } else {
      delete root.dataset['reduceMotion'];
    }
  }

  private mutate(updater: (prev: StudyPersistedState) => StudyPersistedState): void {
    const next = updater(this._state());
    this.saveToStorage(next);
    this._state.set(next);
  }

  private recordActivityTick(
    activity: Record<string, number>,
    amount = 1
  ): Record<string, number> {
    const key = formatLocalDateKey(new Date());
    return {
      ...activity,
      [key]: (activity[key] ?? 0) + amount,
    };
  }

  isCompleted(slug: string): boolean {
    return this._state().completedNotes[slug] !== undefined;
  }

  toggleComplete(slug: string): boolean {
    let nowComplete = false;
    this.mutate((prev) => {
      const nextCompleted = { ...prev.completedNotes };
      if (nextCompleted[slug] !== undefined) {
        delete nextCompleted[slug];
        nowComplete = false;
        return { ...prev, completedNotes: nextCompleted };
      }
      nextCompleted[slug] = Date.now();
      nowComplete = true;
      return {
        ...prev,
        completedNotes: nextCompleted,
        dailyActivity: this.recordActivityTick(prev.dailyActivity, 1),
      };
    });
    return nowComplete;
  }

  markComplete(slug: string): void {
    this.mutate((prev) => {
      if (prev.completedNotes[slug] !== undefined) return prev;
      return {
        ...prev,
        completedNotes: { ...prev.completedNotes, [slug]: Date.now() },
        dailyActivity: this.recordActivityTick(prev.dailyActivity, 1),
      };
    });
  }

  toggleBookmark(slug: string): void {
    this.mutate((prev) => {
      const exists = prev.bookmarks.includes(slug);
      const bookmarks = exists
        ? prev.bookmarks.filter((s) => s !== slug)
        : [slug, ...prev.bookmarks];
      return { ...prev, bookmarks };
    });
  }

  toggleStarQuestion(questionId: string): void {
    this.mutate((prev) => {
      const exists = prev.starredQuestions.includes(questionId);
      const starredQuestions = exists
        ? prev.starredQuestions.filter((id) => id !== questionId)
        : [questionId, ...prev.starredQuestions];
      return { ...prev, starredQuestions };
    });
  }

  togglePinExample(exampleId: string): void {
    this.mutate((prev) => {
      const exists = prev.pinnedExamples.includes(exampleId);
      const pinnedExamples = exists
        ? prev.pinnedExamples.filter((id) => id !== exampleId)
        : [exampleId, ...prev.pinnedExamples];
      return { ...prev, pinnedExamples };
    });
  }

  updateNoteProgress(slug: string, scrollPct: number): void {
    const clamped = Math.max(0, Math.min(100, Math.round(scrollPct)));
    const cur = this._state();
    if (cur.lastRead?.slug === slug && cur.noteScrollPositions[slug] === clamped) {
      return;
    }
    this.mutate((prev) => ({
      ...prev,
      lastRead: { slug, scrollPct: clamped, updatedAt: Date.now() },
      noteScrollPositions: { ...prev.noteScrollPositions, [slug]: clamped },
    }));
  }

  getSavedScrollPct(slug: string): number {
    return this._state().noteScrollPositions[slug] ?? 0;
  }

  recordFlashcardRating(questionId: string, rating: FlashcardRating): void {
    this.mutate((prev) => {
      const existing = prev.flashcardRatings[questionId];
      const missedCount =
        (existing?.missedCount ?? 0) + (rating === 'missed' ? 1 : 0);
      const nextStarred =
        rating === 'missed' && !prev.starredQuestions.includes(questionId)
          ? [questionId, ...prev.starredQuestions]
          : prev.starredQuestions;
      return {
        ...prev,
        starredQuestions: nextStarred,
        flashcardRatings: {
          ...prev.flashcardRatings,
          [questionId]: {
            rating,
            updatedAt: Date.now(),
            missedCount,
            attempts: (existing?.attempts ?? 0) + 1,
          },
        },
        dailyActivity: this.recordActivityTick(prev.dailyActivity, 1),
      };
    });
  }

  recordQuizAttempt(attempt: QuizAttempt): void {
    this.mutate((prev) => ({
      ...prev,
      quizHistory: [attempt, ...prev.quizHistory].slice(0, 50),
      dailyActivity: this.recordActivityTick(prev.dailyActivity, 2),
    }));
  }

  toggleStudyPlanStep(stepId: string): void {
    this.mutate((prev) => {
      const next = { ...prev.studyPlanCompleted };
      if (next[stepId]) delete next[stepId];
      else next[stepId] = true;
      return {
        ...prev,
        studyPlanCompleted: next,
        dailyActivity: next[stepId]
          ? this.recordActivityTick(prev.dailyActivity, 1)
          : prev.dailyActivity,
      };
    });
  }

  toggleChecklistItem(itemId: string): void {
    this.mutate((prev) => {
      const next = { ...prev.checklistCompleted };
      if (next[itemId]) delete next[itemId];
      else next[itemId] = true;
      return { ...prev, checklistCompleted: next };
    });
  }

  addRecentSearch(query: string): void {
    const q = query.trim();
    if (!q) return;
    this.mutate((prev) => ({
      ...prev,
      recentSearches: [q, ...prev.recentSearches.filter((x) => x !== q)].slice(0, 6),
    }));
  }

  updateSettings(partial: Partial<StudySettings>): void {
    this.mutate((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  }

  saveCustomTheme(
    input: {
      id?: string;
      name: string;
      primaryHex: string;
      secondaryHex: string;
      accentHex: string;
    },
    activate = true
  ): CustomHexTheme {
    const primaryHex = normalizeHex(input.primaryHex) ?? '#f4f0e7';
    const secondaryHex = normalizeHex(input.secondaryHex) ?? '#fefdf9';
    const accentHex = normalizeHex(input.accentHex) ?? '#ec7728';
    const cleanName = input.name.trim().slice(0, 48) || 'Custom Theme';
    const now = Date.now();
    const id =
      input.id && this._state().customThemes.some((t) => t.id === input.id)
        ? input.id
        : `custom-${now}-${Math.random().toString(36).slice(2, 6)}`;

    let savedTheme: CustomHexTheme = {
      id,
      name: cleanName,
      primaryHex,
      secondaryHex,
      accentHex,
      createdAt: now,
      updatedAt: now,
    };

    this.mutate((prev) => {
      const existing = prev.customThemes.find((t) => t.id === id);
      if (existing) {
        savedTheme = {
          ...existing,
          name: cleanName,
          primaryHex,
          secondaryHex,
          accentHex,
          updatedAt: now,
        };
      }
      const nextThemes = existing
        ? prev.customThemes.map((t) => (t.id === id ? savedTheme : t))
        : [savedTheme, ...prev.customThemes];
      return {
        ...prev,
        customThemes: nextThemes,
        settings: activate
          ? { ...prev.settings, activeCustomThemeId: savedTheme.id }
          : prev.settings,
      };
    });
    return savedTheme;
  }

  applyCustomTheme(id: string): void {
    if (!this._state().customThemes.some((t) => t.id === id)) return;
    this.mutate((prev) => ({
      ...prev,
      settings: { ...prev.settings, activeCustomThemeId: id },
    }));
  }

  deleteCustomTheme(id: string): void {
    this.mutate((prev) => ({
      ...prev,
      customThemes: prev.customThemes.filter((t) => t.id !== id),
      settings:
        prev.settings.activeCustomThemeId === id
          ? { ...prev.settings, activeCustomThemeId: null }
          : prev.settings,
    }));
  }

  cycleTheme(): void {
    if (this._state().settings.activeCustomThemeId) {
      const nextMode: ThemeMode = this.effectiveIsDark() ? 'light' : 'dark';
      this.updateSettings({ theme: nextMode, activeCustomThemeId: null });
      return;
    }
    const order: ThemeMode[] = ['system', 'light', 'dark'];
    const current = this._state().settings.theme;
    const next = order[(order.indexOf(current) + 1) % order.length];
    this.updateSettings({ theme: next, activeCustomThemeId: null });
  }

  getWeakestModules(modules: ModuleSummary[], questions: InterviewQuestion[]): WeakModuleStat[] {
    const ratings = this._state().flashcardRatings;
    const qById = new Map(questions.map((q) => [q.id, q]));
    const statsByMod = new Map<string, { missed: number; unsure: number }>();

    for (const [qId, rec] of Object.entries(ratings)) {
      const q = qById.get(qId);
      if (!q) continue;
      if (rec.rating !== 'missed' && rec.rating !== 'unsure') continue;
      const cur = statsByMod.get(q.moduleSlug) ?? { missed: 0, unsure: 0 };
      if (rec.rating === 'missed') cur.missed++;
      else cur.unsure++;
      statsByMod.set(q.moduleSlug, cur);
    }

    const result: WeakModuleStat[] = [];
    for (const mod of modules) {
      const st = statsByMod.get(mod.slug);
      if (!st) continue;
      result.push({
        module: mod,
        missedCount: st.missed,
        unsureCount: st.unsure,
        weakScore: st.missed * 2 + st.unsure,
      });
    }
    return result.sort((a, b) => b.weakScore - a.weakScore).slice(0, 3);
  }

  getNotesDueForRevision(notes: NoteMeta[], nowMs = Date.now()): NoteMeta[] {
    const completed = this._state().completedNotes;
    const sevenDaysMs = 7 * 86_400_000;
    return notes
      .filter((n) => {
        const ts = completed[n.slug];
        return ts !== undefined && nowMs - ts > sevenDaysMs;
      })
      .sort((a, b) => (completed[a.slug] ?? 0) - (completed[b.slug] ?? 0));
  }

  exportStateJson(): string {
    return JSON.stringify(this._state(), null, 2);
  }

  importStateJson(jsonString: string): { ok: boolean; error?: string } {
    try {
      const parsed: unknown = JSON.parse(jsonString);
      if (!isPlainObject(parsed)) {
        return { ok: false, error: 'Backup file must contain a JSON object.' };
      }
      if (typeof parsed['schemaVersion'] !== 'number' && !isPlainObject(parsed['settings'])) {
        return { ok: false, error: 'JSON does not match the study progress backup schema.' };
      }
      const sanitized = migrateAndSanitizeState(parsed);
      this.saveToStorage(sanitized);
      this._state.set(sanitized);
      return { ok: true };
    } catch {
      return { ok: false, error: 'Invalid JSON file. Check formatting and try again.' };
    }
  }

  resetAllProgress(): void {
    const currentSettings = this._state().settings;
    const currentCustomThemes = this._state().customThemes;
    const next = {
      ...createDefaultState(),
      customThemes: currentCustomThemes,
      settings: currentSettings,
    };
    this.saveToStorage(next);
    this._state.set(next);
  }
}
