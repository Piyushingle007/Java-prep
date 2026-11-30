import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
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
  FlashcardRating,
  InterviewQuestion,
} from '../../core/models/study.models';
import { ContentDataService } from '../../core/services/content-data.service';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { StudyStoreService } from '../../core/services/study-store.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SafeHtmlPipe } from '../../shared/pipes/safe-html.pipe';
import { buildFlashcardDeck, requeueCardInSession } from './interview-engine';

type SessionPhase = 'setup' | 'active' | 'summary';

interface SessionResultEntry {
  question: InterviewQuestion;
  rating: FlashcardRating;
}

@Component({
  selector: 'app-interview-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, SafeHtmlPipe],
  templateUrl: './interview.page.html',
  styleUrl: './interview.page.scss',
})
export class InterviewPage implements OnInit {
  protected readonly content = inject(ContentDataService);
  protected readonly store = inject(StudyStoreService);
  private readonly shell = inject(ShellUiService);
  private readonly route = inject(ActivatedRoute);
  private readonly titleService = inject(Title);

  private readonly initialQuery = toSignal(this.route.queryParamMap);

  readonly allQuestions = signal<InterviewQuestion[]>([]);
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);

  // Setup config
  readonly selectedModules = signal<string[]>([]);
  readonly difficulty = signal<DifficultyTier | 'All'>('All');
  readonly cardLimit = signal<10 | 25 | 'all'>(25);
  readonly includeRapidFire = signal<boolean>(true);
  readonly weakOrStarredOnly = signal<boolean>(false);
  readonly shuffleOrder = signal<boolean>(false);

  // Active session state
  readonly phase = signal<SessionPhase>('setup');
  readonly deck = signal<InterviewQuestion[]>([]);
  readonly cardIndex = signal<number>(0);
  readonly flipped = signal<boolean>(false);
  readonly showDeepDive = signal<boolean>(false);
  readonly showFollowUp = signal<boolean>(false);
  readonly statusMessage = signal<string>('');
  readonly sessionResults = signal<Record<string, SessionResultEntry>>({});
  private readonly requeuedIds = signal<Set<string>>(new Set());

  readonly difficulties: readonly (DifficultyTier | 'All')[] = [
    'All',
    'Core',
    'Intermediate',
    'Advanced',
    'Expert / Staff',
  ];

  readonly cardCounts: readonly (10 | 25 | 'all')[] = [10, 25, 'all'];

  readonly matchingPoolCount = computed<number>(() => {
    const qs = this.allQuestions();
    if (qs.length === 0) return 0;
    return buildFlashcardDeck(
      qs,
      {
        moduleSlugs: this.selectedModules(),
        difficulty: this.difficulty(),
        includeRapidFire: this.includeRapidFire(),
        weakOrStarredOnly: this.weakOrStarredOnly(),
        limit: 'all',
        shuffle: false,
      },
      this.store.starredSet(),
      this.store.flashcardRatings()
    ).length;
  });

  readonly currentCard = computed<InterviewQuestion | null>(() => {
    const list = this.deck();
    const idx = this.cardIndex();
    return list[idx] ?? null;
  });

  readonly sessionProgressRatio = computed<number>(() => {
    const total = this.deck().length;
    if (total === 0) return 0;
    return Math.min(1, (this.cardIndex() + 1) / total);
  });

  readonly summaryStats = computed(() => {
    const entries = Object.values(this.sessionResults());
    let gotIt = 0;
    let unsure = 0;
    let missed = 0;
    const missedEntries: SessionResultEntry[] = [];
    const byModule = new Map<string, { label: string; gotIt: number; total: number }>();

    for (const entry of entries) {
      if (entry.rating === 'got-it') gotIt++;
      else if (entry.rating === 'unsure') unsure++;
      else {
        missed++;
        missedEntries.push(entry);
      }

      const modSlug = entry.question.moduleSlug;
      const cur = byModule.get(modSlug) ?? {
        label: `Module ${entry.question.moduleNumber}: ${entry.question.moduleTitle}`,
        gotIt: 0,
        total: 0,
      };
      cur.total++;
      if (entry.rating === 'got-it') cur.gotIt++;
      byModule.set(modSlug, cur);
    }

    const total = entries.length;
    const accuracy = total > 0 ? Math.round((gotIt / total) * 100) : 0;
    return {
      total,
      gotIt,
      unsure,
      missed,
      accuracy,
      missedEntries,
      moduleBreakdown: [...byModule.entries()].map(([slug, stat]) => ({ slug, ...stat })),
    };
  });

  readonly summaryRingOffset = computed<number>(() => {
    const circumference = 251.33;
    return circumference * (1 - this.summaryStats().accuracy / 100);
  });

  private didApplyQueryAutoStart = false;

  constructor() {
    this.shell.setNavigationContext([{ label: 'Interview flashcards', route: null }]);
    this.titleService.setTitle('Interview Flashcards — Core Java Interview Studio');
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
    if (q?.get('weak') === '1') {
      this.weakOrStarredOnly.set(true);
    }
    if (q?.get('shuffle') === '1') {
      this.shuffleOrder.set(true);
    }
    this.loadQuestionsPool();
  }

  loadQuestionsPool(): void {
    this.loading.set(true);
    this.error.set(null);
    this.content
      .loadQuestions()
      .then((qs) => {
        this.allQuestions.set(qs);
        this.loading.set(false);
        const q = this.initialQuery();
        if (!this.didApplyQueryAutoStart && (q?.get('shuffle') === '1' || q?.get('modules'))) {
          this.didApplyQueryAutoStart = true;
          this.startSession();
        }
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Unable to load interview questions.';
        this.error.set(msg);
        this.loading.set(false);
      });
  }

  toggleModuleSelection(slug: string): void {
    this.selectedModules.update((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  }

  onDifficultyChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as DifficultyTier | 'All';
    this.difficulty.set(val);
  }

  startSession(overrideCards?: InterviewQuestion[]): void {
    const built =
      overrideCards ??
      buildFlashcardDeck(
        this.allQuestions(),
        {
          moduleSlugs: this.selectedModules(),
          difficulty: this.difficulty(),
          includeRapidFire: this.includeRapidFire(),
          weakOrStarredOnly: this.weakOrStarredOnly(),
          limit: this.cardLimit(),
          shuffle: this.shuffleOrder(),
        },
        this.store.starredSet(),
        this.store.flashcardRatings()
      );

    if (built.length === 0) return;

    this.deck.set(built);
    this.cardIndex.set(0);
    this.flipped.set(false);
    this.showDeepDive.set(false);
    this.showFollowUp.set(false);
    this.sessionResults.set({});
    this.requeuedIds.set(new Set());
    this.statusMessage.set(`Started session with ${built.length} cards.`);
    this.phase.set('active');
  }

  flipCard(): void {
    const next = !this.flipped();
    this.flipped.set(next);
    this.statusMessage.set(next ? 'Answer revealed.' : 'Question prompt shown.');
  }

  rateCard(rating: FlashcardRating): void {
    const card = this.currentCard();
    if (!card) return;

    this.store.recordFlashcardRating(card.id, rating);
    this.sessionResults.update((prev) => ({
      ...prev,
      [card.id]: { question: card, rating },
    }));

    if (rating === 'missed') {
      const res = requeueCardInSession(this.deck(), this.cardIndex(), card, this.requeuedIds());
      if (res.requeued) {
        this.deck.set(res.nextDeck);
        this.requeuedIds.update((prev) => new Set([...prev, card.id]));
      }
    }

    this.advanceCard();
  }

  skipCard(): void {
    this.advanceCard();
  }

  previousCard(): void {
    if (this.cardIndex() <= 0) return;
    this.cardIndex.update((i) => i - 1);
    this.flipped.set(false);
    this.showDeepDive.set(false);
    this.showFollowUp.set(false);
  }

  private advanceCard(): void {
    const nextIdx = this.cardIndex() + 1;
    if (nextIdx >= this.deck().length) {
      this.phase.set('summary');
      this.statusMessage.set('Flashcard session completed.');
      return;
    }
    this.cardIndex.set(nextIdx);
    this.flipped.set(false);
    this.showDeepDive.set(false);
    this.showFollowUp.set(false);
  }

  retryMissedCards(): void {
    const missed = this.summaryStats().missedEntries.map((e) => e.question);
    if (missed.length > 0) {
      this.startSession(missed);
    }
  }

  backToSetup(): void {
    this.phase.set('setup');
  }

  @HostListener('window:keydown', ['$event'])
  onWindowKeydown(event: KeyboardEvent): void {
    if (this.phase() !== 'active' || this.shell.searchOpen()) return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.tagName === 'BUTTON' ||
        target.tagName === 'A' ||
        target.isContentEditable)
    ) {
      if (event.key === '1' || event.key === '2' || event.key === '3') {
        // Number rating shortcuts are safe even when focus is on another button
      } else {
        return;
      }
    }

    const card = this.currentCard();
    if (!card) return;

    if (event.code === 'Space') {
      event.preventDefault();
      this.flipCard();
    } else if (event.key === '1' && this.flipped()) {
      event.preventDefault();
      this.rateCard('missed');
    } else if (event.key === '2' && this.flipped()) {
      event.preventDefault();
      this.rateCard('unsure');
    } else if (event.key === '3' && this.flipped()) {
      event.preventDefault();
      this.rateCard('got-it');
    } else if (event.key.toLowerCase() === 's') {
      event.preventDefault();
      this.store.toggleStarQuestion(card.id);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      this.previousCard();
    }
  }
}
