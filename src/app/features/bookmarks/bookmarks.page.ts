import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { InterviewQuestion, JavaExample, NoteMeta } from '../../core/models/study.models';
import { ContentDataService } from '../../core/services/content-data.service';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { StudyStoreService } from '../../core/services/study-store.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SafeHtmlPipe } from '../../shared/pipes/safe-html.pipe';

type BookmarkTab = 'notes' | 'questions' | 'examples';

@Component({
  selector: 'app-bookmarks-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, SafeHtmlPipe],
  templateUrl: './bookmarks.page.html',
  styleUrl: './bookmarks.page.scss',
})
export class BookmarksPage implements OnInit {
  protected readonly content = inject(ContentDataService);
  protected readonly store = inject(StudyStoreService);
  private readonly shell = inject(ShellUiService);
  private readonly titleService = inject(Title);

  readonly activeTab = signal<BookmarkTab>('notes');
  readonly questions = signal<InterviewQuestion[]>([]);
  readonly examples = signal<JavaExample[]>([]);
  readonly loadingQuestions = signal<boolean>(false);
  readonly loadingExamples = signal<boolean>(false);
  readonly expandedQIds = signal<Record<string, boolean>>({});
  private questionsLoaded = false;
  private examplesLoaded = false;

  readonly bookmarkedNotes = computed<NoteMeta[]>(() => {
    const manifest = this.content.manifest();
    if (!manifest) return [];
    const bySlug = new Map(manifest.notes.map((n) => [n.slug, n]));
    return this.store
      .bookmarks()
      .map((slug) => bySlug.get(slug))
      .filter((n): n is NoteMeta => !!n);
  });

  readonly weakOrStarredQuestions = computed<InterviewQuestion[]>(() => {
    const starred = this.store.starredSet();
    const ratings = this.store.flashcardRatings();
    return this.questions().filter((q) => {
      if (starred.has(q.id)) return true;
      const rec = ratings[q.id];
      return rec?.rating === 'missed' || rec?.rating === 'unsure';
    });
  });

  readonly pinnedExamplesList = computed<JavaExample[]>(() => {
    const pinned = this.store.pinnedExampleSet();
    return this.examples().filter((ex) => pinned.has(ex.id));
  });

  constructor() {
    this.shell.setNavigationContext([{ label: 'Bookmarks and weak list', route: null }]);
    this.titleService.setTitle('Bookmarks & Weak List — Core Java Interview Studio');
  }

  ngOnInit(): void {
    const hasWeakOrStarred =
      this.store.starredQuestions().length > 0 ||
      Object.values(this.store.flashcardRatings()).some(
        (r) => r.rating === 'missed' || r.rating === 'unsure'
      );
    if (hasWeakOrStarred) {
      this.ensureQuestionsLoaded();
    }
    if (this.store.pinnedExamples().length > 0) {
      this.ensureExamplesLoaded();
    }
  }

  selectTab(tab: BookmarkTab): void {
    this.activeTab.set(tab);
    if (tab === 'questions') {
      this.ensureQuestionsLoaded();
    } else if (tab === 'examples') {
      this.ensureExamplesLoaded();
    }
  }

  private ensureQuestionsLoaded(): void {
    if (this.questionsLoaded || this.loadingQuestions()) return;
    this.loadingQuestions.set(true);
    this.content
      .loadQuestions()
      .then((qs) => {
        this.questions.set(qs);
        this.questionsLoaded = true;
      })
      .catch(() => undefined)
      .finally(() => this.loadingQuestions.set(false));
  }

  private ensureExamplesLoaded(): void {
    if (this.examplesLoaded || this.loadingExamples()) return;
    this.loadingExamples.set(true);
    this.content
      .loadExamples()
      .then((exs) => {
        this.examples.set(exs);
        this.examplesLoaded = true;
      })
      .catch(() => undefined)
      .finally(() => this.loadingExamples.set(false));
  }

  toggleExpandQuestion(id: string): void {
    this.expandedQIds.update((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  ratingLabel(qId: string): string | null {
    const r = this.store.flashcardRatings()[qId]?.rating;
    if (r === 'missed') return 'Missed';
    if (r === 'unsure') return 'Unsure';
    if (r === 'got-it') return 'Got it';
    return null;
  }
}
