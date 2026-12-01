export type DifficultyTier = 'Core' | 'Intermediate' | 'Advanced' | 'Expert / Staff';

export type NoteStatusFilter = 'all' | 'not-started' | 'done' | 'bookmarked';

export type NoteSortOption = 'order' | 'difficulty' | 'read-time';

export type ThemeMode = 'system' | 'light' | 'dark';

export type AccentPaletteId = 'teal' | 'indigo' | 'cobalt' | 'emerald' | 'amber' | 'plum';

export type FontSizeScale = 'compact' | 'comfortable' | 'large';

export interface HeadingRef {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface ModuleSummary {
  id: string;
  number: string;
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  guideSlugs: string[];
  noteCount: number;
  estimatedMinutes: number;
  totalQuestions: number;
}

export interface VideoChapter {
  label: string;
  seconds: number;
}

export interface VideoSpec {
  url: string;
  provider: 'youtube' | 'video';
  embedUrl: string | null;
  chapters: VideoChapter[];
}

export interface NoteMeta {
  id: string;
  number: number;
  numberLabel: string;
  slug: string;
  moduleSlug: string;
  moduleNumber: string;
  moduleTitle: string;
  title: string;
  topic: string;
  rawDifficulty: string;
  difficultyTier: DifficultyTier;
  estimatedMinutes: number;
  estimatedLabel: string;
  javaVersions: string[];
  tags: string[];
  wordCount: number;
  questionCount: number;
  puzzleCount: number;
  mermaidCount: number;
  exampleIds: string[];
  video: VideoSpec | null;
  headings: HeadingRef[];
  prevSlug: string | null;
  nextSlug: string | null;
}

export interface MetaDocSummary {
  slug: string;
  filename: string;
  title: string;
  wordCount: number;
  headings: HeadingRef[];
}

export interface ParseWarning {
  type: 'legacy-link' | 'example-link' | 'mermaid-syntax' | 'metadata-fallback' | 'qa-fallback' | 'puzzle-fallback';
  file: string;
  source: string;
  resolvedTo?: string;
  detail: string;
}

export interface ManifestStats {
  totalGuides: number;
  totalMeta: number;
  totalExamples: number;
  totalQuestions: number;
  totalRapidFire: number;
  totalPuzzles: number;
  totalMermaidDiagrams: number;
  totalWords: number;
  totalChecklistItems: number;
}

export interface ContentManifest {
  generatedAt: string;
  stats: ManifestStats;
  modules: ModuleSummary[];
  notes: NoteMeta[];
  metaDocs: MetaDocSummary[];
  warnings: ParseWarning[];
}

export type CalloutVariant =
  | 'why'
  | 'terms'
  | 'gotchas'
  | 'wrong-answers'
  | 'production'
  | 'tradeoffs'
  | 'evolution'
  | 'note'
  | 'tip'
  | 'warning';

export interface MockRoundExchange {
  role: 'Interviewer' | 'Candidate';
  html: string;
}

export interface MockRoundBlock {
  roundNumber: number;
  title: string;
  exchanges: MockRoundExchange[];
  rubricScore: string;
}

export type NoteBodyBlock =
  | { kind: 'html'; html: string }
  | { kind: 'callout'; variant: CalloutVariant; title: string; id: string; html: string }
  | { kind: 'mermaid'; id: string; title: string | null; code: string }
  | { kind: 'code'; id: string; lang: string; filename: string | null; code: string; html: string; lineCount: number }
  | { kind: 'mock-round'; round: MockRoundBlock };

export type QuestionTier = 'warm-up' | 'intermediate' | 'senior-staff';

export type QuestionSource = 'topic' | 'rapid-fire' | 'behavioral';

export interface InterviewQuestion {
  id: string;
  index: number;
  source: QuestionSource;
  noteSlug: string;
  noteTitle: string;
  noteNumber: number;
  moduleSlug: string;
  moduleNumber: string;
  moduleTitle: string;
  tier: QuestionTier;
  difficultyTier: DifficultyTier;
  question: string;
  spokenHtml: string;
  spokenText: string;
  deepDiveHtml: string | null;
  followUpHtml: string | null;
  mcqEligible: boolean;
}

export interface PuzzleItem {
  id: string;
  title: string;
  promptHtml: string;
  solutionHtml: string;
}

export interface RevisionChecklistItem {
  id: string;
  title: string;
  detailHtml: string;
  rawText: string;
}

export interface RevisionBox {
  noteSlug: string;
  noteNumber: number;
  noteTitle: string;
  moduleSlug: string;
  moduleNumber: string;
  moduleTitle: string;
  asciiSummary: string | null;
  summaryBullets: string[];
  checklistItems: RevisionChecklistItem[];
}

export interface GuideLinkCard {
  slug: string;
  route: string;
  title: string;
  description: string;
  kind: 'note' | 'meta' | 'example';
}

export interface NoteDetail {
  meta: NoteMeta;
  toc: HeadingRef[];
  bodyBlocks: NoteBodyBlock[];
  questions: InterviewQuestion[];
  puzzles: PuzzleItem[];
  revisionBox: RevisionBox | null;
  relatedLinks: GuideLinkCard[];
}

export interface MetaDocDetail {
  meta: MetaDocSummary;
  toc: HeadingRef[];
  bodyBlocks: NoteBodyBlock[];
}

export interface JavaExample {
  id: string;
  slug: string;
  fileName: string;
  relativePath: string;
  packageName: string;
  className: string;
  moduleSlug: string;
  moduleNumber: string;
  moduleTitle: string;
  noteSlug: string | null;
  noteTitle: string | null;
  compileCmd: string;
  runCmd: string;
  expectedOutputSummary: string;
  code: string;
  highlightedHtml: string;
  lineCount: number;
}

export interface CheatSheetSection {
  id: string;
  title: string;
  html: string;
}

export interface RevisionBundle {
  boxes: RevisionBox[];
  cheatSheets: CheatSheetSection[];
  topGotchasHtml: string;
  topGotchasItems: { id: string; title: string; html: string }[];
}

export interface StudyTrackDay {
  id: string;
  label: string;
  title: string;
  summary: string;
  groupTitle: string;
  guideSlugs: string[];
}

export interface StudyTrack {
  id: 'track-a' | 'track-b' | 'track-c';
  name: string;
  subtitle: string;
  durationDays: number;
  days: StudyTrackDay[];
}

export interface InterviewRoundMapping {
  round: string;
  objective: string;
  guides: { slug: string; label: string }[];
}

export interface CoverageChecklistItem {
  id: string;
  text: string;
}

export interface CoverageChecklistGuide {
  guideSlug: string;
  guideTitle: string;
  moduleNumber: string;
  items: CoverageChecklistItem[];
}

export interface StudyPlanBundle {
  dependencyAscii: string;
  foundationPaths: { title: string; summary: string }[];
  interviewRounds: InterviewRoundMapping[];
  tracks: StudyTrack[];
  checklistByGuide: CoverageChecklistGuide[];
}

export interface SearchNoteEntry {
  slug: string;
  number: number;
  title: string;
  moduleSlug: string;
  moduleNumber: string;
  moduleTitle: string;
  difficultyTier: DifficultyTier;
  tags: string[];
  headingsText: string;
  termsText: string;
  snippet: string;
}

export interface SearchQuestionEntry {
  id: string;
  question: string;
  answerSnippet: string;
  noteSlug: string;
  noteTitle: string;
  moduleSlug: string;
  moduleNumber: string;
  difficultyTier: DifficultyTier;
  source: QuestionSource;
}

export interface SearchExampleEntry {
  id: string;
  slug: string;
  className: string;
  fileName: string;
  relativePath: string;
  noteSlug: string | null;
  noteTitle: string | null;
  moduleSlug: string;
  summary: string;
}

export interface SearchTagEntry {
  tag: string;
  count: number;
  noteSlugs: string[];
}

export interface SearchIndexBundle {
  notes: SearchNoteEntry[];
  questions: SearchQuestionEntry[];
  examples: SearchExampleEntry[];
  tags: SearchTagEntry[];
}

export type FlashcardRating = 'missed' | 'unsure' | 'got-it';

export interface FlashcardRecord {
  rating: FlashcardRating;
  updatedAt: number;
  missedCount: number;
  attempts: number;
}

export interface QuizAttempt {
  id: string;
  timestamp: number;
  moduleSlugs: string[];
  difficulty: DifficultyTier | 'All';
  total: number;
  correct: number;
  durationSeconds: number;
  perModule: Record<string, { total: number; correct: number }>;
  missedQuestionIds: string[];
}

export interface CustomHexTheme {
  id: string;
  name: string;
  primaryHex: string;
  secondaryHex: string;
  accentHex: string;
  createdAt: number;
  updatedAt: number;
}

export interface StudySettings {
  theme: ThemeMode;
  accent: AccentPaletteId;
  activeCustomThemeId: string | null;
  fontSize: FontSizeScale;
  showLineNumbers: boolean;
  reduceMotion: boolean;
}

export interface StudyPersistedState {
  schemaVersion: number;
  completedNotes: Record<string, number>;
  bookmarks: string[];
  starredQuestions: string[];
  pinnedExamples: string[];
  lastRead: { slug: string; scrollPct: number; updatedAt: number } | null;
  noteScrollPositions: Record<string, number>;
  flashcardRatings: Record<string, FlashcardRecord>;
  quizHistory: QuizAttempt[];
  dailyActivity: Record<string, number>;
  studyPlanCompleted: Record<string, boolean>;
  checklistCompleted: Record<string, boolean>;
  recentSearches: string[];
  customThemes: CustomHexTheme[];
  settings: StudySettings;
}
