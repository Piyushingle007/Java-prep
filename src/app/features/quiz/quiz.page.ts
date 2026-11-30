import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  DifficultyTier,
  InterviewQuestion,
  QuizAttempt,
} from '../../core/models/study.models';
import { ContentDataService } from '../../core/services/content-data.service';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { StudyStoreService } from '../../core/services/study-store.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SafeHtmlPipe } from '../../shared/pipes/safe-html.pipe';
import { QuizQuestionItem, buildQuizQuestions } from './quiz-engine';

type QuizPhase = 'setup' | 'active' | 'results';

interface AnsweredRecord {
  item: QuizQuestionItem;
  selectedOptionId: string | null;
  isCorrect: boolean;
}

interface TrendPoint {
  x: number;
  y: number;
  pct: number;
  label: string;
}

@Component({
  selector: 'app-quiz-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, SafeHtmlPipe],
  templateUrl: './quiz.page.html',
  styleUrl: './quiz.page.scss',
})
export class QuizPage implements OnInit, OnDestroy {
  protected readonly content = inject(ContentDataService);
  protected readonly store = inject(StudyStoreService);
  private readonly shell = inject(ShellUiService);
  private readonly route = inject(ActivatedRoute);
  private readonly titleService = inject(Title);

  private readonly initialQuery = toSignal(this.route.queryParamMap);

  readonly allQuestions = signal<InterviewQuestion[]>([]);
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);

  readonly selectedModules = signal<string[]>([]);
  readonly difficulty = signal<DifficultyTier | 'All'>('All');
  readonly questionCount = signal<5 | 10 | 20>(10);
  readonly useQuestionTimer = signal<boolean>(false);

  readonly phase = signal<QuizPhase>('setup');
  readonly items = signal<QuizQuestionItem[]>([]);
  readonly currentIndex = signal<number>(0);
  readonly selectedOptionId = signal<string | null>(null);
  readonly checked = signal<boolean>(false);
  readonly answers = signal<AnsweredRecord[]>([]);
  readonly elapsedSeconds = signal<number>(0);
  readonly questionRemaining = signal<number>(60);
  readonly statusMessage = signal<string>('');

  readonly difficulties: readonly (DifficultyTier | 'All')[] = [
    'All',
    'Core',
    'Intermediate',
    'Advanced',
    'Expert / Staff',
  ];

  readonly quizCounts: readonly (5 | 10 | 20)[] = [5, 10, 20];
  readonly optionLetters = ['A', 'B', 'C', 'D'] as const;

  private timerHandle: ReturnType<typeof setInterval> | null = null;

  readonly eligibleCount = computed<number>(() => {
    const modSet = new Set(this.selectedModules());
    const diff = this.difficulty();
    return this.allQuestions().filter((q) => {
      if (!q.mcqEligible || q.spokenText.trim().length < 12) return false;
      if (modSet.size > 0 && !modSet.has(q.moduleSlug)) return false;
      if (diff !== 'All' && q.difficultyTier !== diff) return false;
      return true;
    }).length;
  });

  readonly currentItem = computed<QuizQuestionItem | null>(
    () => this.items()[this.currentIndex()] ?? null
  );

  readonly progressRatio = computed<number>(() => {
    const total = this.items().length;
    if (total === 0) return 0;
    return Math.min(1, (this.currentIndex() + 1) / total);
  });

  readonly resultsSummary = computed(() => {
    const list = this.answers();
    const correct = list.filter((r) => r.isCorrect).length;
    const total = list.length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const missed = list.filter((r) => !r.isCorrect);

    const byMod = new Map<string, { label: string; correct: number; total: number }>();
    for (const r of list) {
      const mSlug = r.item.question.moduleSlug;
      const cur = byMod.get(mSlug) ?? {
        label: `Module ${r.item.question.moduleNumber}: ${r.item.question.moduleTitle}`,
        correct: 0,
        total: 0,
      };
      cur.total++;
      if (r.isCorrect) cur.correct++;
      byMod.set(mSlug, cur);
    }

    return {
      correct,
      total,
      pct,
      missed,
      moduleBreakdown: [...byMod.entries()].map(([slug, st]) => ({ slug, ...st })),
    };
  });

  readonly resultsRingOffset = computed<number>(() => {
    const circumference = 251.33;
    return circumference * (1 - this.resultsSummary().pct / 100);
  });

  readonly trendSeries = computed(() => {
    const recent = [...this.store.quizHistory()].slice(0, 12).reverse();
    if (recent.length === 0) {
      return { points: [] as TrendPoint[], polyline: '' };
    }
    const width = 460;
    const height = 110;
    const padX = 28;
    const padY = 14;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;

    const points: TrendPoint[] = recent.map((attempt, idx) => {
      const pct = attempt.total > 0 ? Math.round((attempt.correct / attempt.total) * 100) : 0;
      const x = recent.length === 1 ? width / 2 : padX + (idx / (recent.length - 1)) * usableW;
      const y = padY + (1 - pct / 100) * usableH;
      return {
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
        pct,
        label: `Attempt ${idx + 1}: ${attempt.correct}/${attempt.total} (${pct}%)`,
      };
    });

    const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
    return { points, polyline };
  });

  constructor() {
    this.shell.setNavigationContext([{ label: 'Quiz mode', route: null }]);
    this.titleService.setTitle('Quiz Mode — Core Java Interview Studio');
  }

  ngOnInit(): void {
    const q = this.initialQuery();
    const modsParam = q?.get('modules');
    if (modsParam) {
      this.selectedModules.set(
        modsParam
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      );
    }
    const countParam = Number(q?.get('count'));
    if (countParam === 5 || countParam === 10 || countParam === 20) {
      this.questionCount.set(countParam);
    }
    this.loadPool();
  }

  ngOnDestroy(): void {
    this.stopTimer();
  }

  loadPool(): void {
    this.loading.set(true);
    this.error.set(null);
    this.content
      .loadQuestions()
      .then((qs) => {
        this.allQuestions.set(qs);
        this.loading.set(false);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Unable to load quiz pool.';
        this.error.set(msg);
        this.loading.set(false);
      });
  }

  toggleModule(slug: string): void {
    this.selectedModules.update((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  }

  onDifficultyChange(event: Event): void {
    this.difficulty.set((event.target as HTMLSelectElement).value as DifficultyTier | 'All');
  }

  startQuiz(overrideQuestions?: InterviewQuestion[]): void {
    const pool = overrideQuestions ?? this.allQuestions();
    const built = buildQuizQuestions(
      overrideQuestions ? [...pool, ...this.allQuestions()] : pool,
      {
        moduleSlugs: overrideQuestions ? [] : this.selectedModules(),
        difficulty: overrideQuestions ? 'All' : this.difficulty(),
        count: overrideQuestions ? (Math.min(20, Math.max(5, overrideQuestions.length)) as 5 | 10 | 20) : this.questionCount(),
      },
      Date.now()
    );

    if (built.length === 0) return;

    const finalItems = overrideQuestions
      ? built.filter((item) => overrideQuestions.some((oq) => oq.id === item.question.id))
      : built;

    this.items.set(finalItems.length > 0 ? finalItems : built);
    this.currentIndex.set(0);
    this.selectedOptionId.set(null);
    this.checked.set(false);
    this.answers.set([]);
    this.elapsedSeconds.set(0);
    this.questionRemaining.set(60);
    this.phase.set('active');
    this.startTimer();
  }

  private startTimer(): void {
    this.stopTimer();
    this.timerHandle = setInterval(() => {
      if (this.phase() !== 'active') return;
      this.elapsedSeconds.update((s) => s + 1);
      if (this.useQuestionTimer() && !this.checked()) {
        const rem = this.questionRemaining() - 1;
        this.questionRemaining.set(Math.max(0, rem));
        if (rem <= 0) {
          this.checkAnswer();
        }
      }
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timerHandle !== null) {
      clearInterval(this.timerHandle);
      this.timerHandle = null;
    }
  }

  selectOption(optId: string): void {
    if (this.checked()) return;
    this.selectedOptionId.set(optId);
  }

  checkAnswer(): void {
    const item = this.currentItem();
    if (!item || this.checked()) return;
    const chosenId = this.selectedOptionId();
    const isCorrect = chosenId === item.correctOptionId;

    this.checked.set(true);
    this.answers.update((prev) => [
      ...prev,
      { item, selectedOptionId: chosenId, isCorrect },
    ]);
    this.statusMessage.set(isCorrect ? 'Correct answer.' : 'Incorrect. Review the explanation.');
  }

  nextQuestion(): void {
    const nextIdx = this.currentIndex() + 1;
    if (nextIdx >= this.items().length) {
      this.finishQuiz();
      return;
    }
    this.currentIndex.set(nextIdx);
    this.selectedOptionId.set(null);
    this.checked.set(false);
    this.questionRemaining.set(60);
    this.statusMessage.set('');
  }

  private finishQuiz(): void {
    this.stopTimer();
    const list = this.answers();
    const perModule: Record<string, { total: number; correct: number }> = {};
    const missedIds: string[] = [];
    let correct = 0;

    for (const r of list) {
      const mSlug = r.item.question.moduleSlug;
      if (!perModule[mSlug]) {
        perModule[mSlug] = { total: 0, correct: 0 };
      }
      perModule[mSlug].total++;
      if (r.isCorrect) {
        correct++;
        perModule[mSlug].correct++;
      } else {
        missedIds.push(r.item.question.id);
      }
    }

    const attempt: QuizAttempt = {
      id: `quiz-${Date.now()}`,
      timestamp: Date.now(),
      moduleSlugs: this.selectedModules(),
      difficulty: this.difficulty(),
      total: list.length,
      correct,
      durationSeconds: this.elapsedSeconds(),
      perModule,
      missedQuestionIds: missedIds,
    };
    this.store.recordQuizAttempt(attempt);
    this.phase.set('results');
  }

  retryMissed(): void {
    const missedQs = this.resultsSummary().missed.map((m) => m.item.question);
    if (missedQs.length === 0) return;
    const finalItems = buildQuizQuestions(
      [...missedQs, ...this.allQuestions()],
      { moduleSlugs: [], difficulty: 'All', count: 20 },
      Date.now()
    ).filter((it) => missedQs.some((m) => m.id === it.question.id));
    if (finalItems.length === 0) return;
    this.items.set(finalItems);
    this.currentIndex.set(0);
    this.selectedOptionId.set(null);
    this.checked.set(false);
    this.answers.set([]);
    this.elapsedSeconds.set(0);
    this.questionRemaining.set(60);
    this.phase.set('active');
    this.startTimer();
  }

  backToSetup(): void {
    this.stopTimer();
    this.phase.set('setup');
  }

  formatDuration(seconds: number): string {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  formatAttemptDate(ts: number): string {
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(
      new Date(ts)
    );
  }

  optionTextById(item: QuizQuestionItem, optId: string | null): string {
    if (!optId) return 'Timed out without selection';
    return item.options.find((o) => o.id === optId)?.text ?? 'None';
  }
}
