import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ContentDataService } from '../../core/services/content-data.service';
import { StudyStoreService } from '../../core/services/study-store.service';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { JavaExample, NoteDetail, NoteMeta } from '../../core/models/study.models';
import { SafeHtmlPipe } from '../../shared/pipes/safe-html.pipe';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { CodeBlockComponent } from '../../shared/components/code-block/code-block.component';
import { MermaidDiagramComponent } from '../../shared/components/mermaid-diagram/mermaid-diagram.component';
import { ExampleDrawerComponent } from '../../shared/components/example-drawer/example-drawer.component';
import { PuzzleBankComponent } from '../../shared/components/puzzle-bank/puzzle-bank.component';
import { QaBankComponent } from '../../shared/components/qa-bank/qa-bank.component';

@Component({
  selector: 'app-note-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    SafeHtmlPipe,
    IconComponent,
    CodeBlockComponent,
    MermaidDiagramComponent,
    ExampleDrawerComponent,
    PuzzleBankComponent,
    QaBankComponent,
  ],
  templateUrl: './note.page.html',
  styleUrl: './note.page.scss',
})
export class NotePage implements OnDestroy {
  protected readonly content = inject(ContentDataService);
  protected readonly store = inject(StudyStoreService);
  private readonly shell = inject(ShellUiService);
  private readonly router = inject(Router);

  readonly slug = input.required<string>();

  private readonly proseRoot = viewChild<ElementRef<HTMLElement>>('proseRoot');
  private readonly tocSheet = viewChild<ElementRef<HTMLDialogElement>>('tocSheet');
  private readonly videoIframe = viewChild<ElementRef<HTMLIFrameElement>>('videoIframe');
  private readonly videoEl = viewChild<ElementRef<HTMLVideoElement>>('videoEl');

  readonly note = signal<NoteDetail | null>(null);
  readonly linkedExamples = signal<JavaExample[]>([]);
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);

  readonly scrollRatio = signal<number>(0);
  readonly activeHeadingId = signal<string>('');
  readonly copiedLink = signal<boolean>(false);
  readonly completeStatusMsg = signal<string>('');
  readonly inlineTocOpen = signal<boolean>(false);
  readonly resumePromptPct = signal<number>(0);
  readonly activeVideoSeek = signal<number | null>(null);

  private intersectionObserver: IntersectionObserver | null = null;
  private rafPending = false;
  private loadSeq = 0;
  private scrollPersistTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingScrollPct: number | null = null;
  private lastPersistedScrollPct = -1;
  private activeScrollSlug = '';

  readonly prevNote = computed<NoteMeta | null>(() => {
    const n = this.note();
    const manifest = this.content.manifest();
    if (!n?.meta.prevSlug || !manifest) return null;
    return manifest.notes.find((item) => item.slug === n.meta.prevSlug) ?? null;
  });

  readonly nextNote = computed<NoteMeta | null>(() => {
    const n = this.note();
    const manifest = this.content.manifest();
    if (!n?.meta.nextSlug || !manifest) return null;
    return manifest.notes.find((item) => item.slug === n.meta.nextSlug) ?? null;
  });

  readonly isBookmarked = computed(() => this.store.bookmarkedSet().has(this.slug()));
  readonly isCompleted = computed(() => this.store.isCompleted(this.slug()));

  readonly videoEmbedSrc = computed(() => {
    const v = this.note()?.meta.video;
    if (!v || v.provider !== 'youtube' || !v.embedUrl) return null;
    const seek = this.activeVideoSeek();
    return seek != null ? `${v.embedUrl}&start=${seek}&autoplay=1` : v.embedUrl;
  });

  constructor() {
    effect(() => {
      const currentSlug = this.slug();
      if (currentSlug) {
        void this.loadNoteData(currentSlug);
      }
    });

    effect((onCleanup) => {
      const el = this.proseRoot()?.nativeElement;
      if (!el) return;
      const handler = (event: MouseEvent) => this.onProseClick(event);
      el.addEventListener('click', handler);
      onCleanup(() => el.removeEventListener('click', handler));
    });

    effect((onCleanup) => {
      const dialog = this.tocSheet()?.nativeElement;
      if (!dialog) return;
      const handler = (event: MouseEvent) => this.onTocBackdropClick(event);
      dialog.addEventListener('click', handler);
      onCleanup(() => dialog.removeEventListener('click', handler));
    });
  }

  ngOnDestroy(): void {
    this.flushPendingScrollSave();
    this.disconnectObserver();
  }

  private flushPendingScrollSave(): void {
    if (this.scrollPersistTimer !== null) {
      clearTimeout(this.scrollPersistTimer);
      this.scrollPersistTimer = null;
    }
    if (this.pendingScrollPct !== null && this.activeScrollSlug) {
      this.store.updateNoteProgress(this.activeScrollSlug, this.pendingScrollPct);
      this.lastPersistedScrollPct = this.pendingScrollPct;
      this.pendingScrollPct = null;
    }
  }

  private async loadNoteData(slug: string): Promise<void> {
    this.flushPendingScrollSave();
    const seq = ++this.loadSeq;
    this.activeScrollSlug = slug;
    this.lastPersistedScrollPct = -1;
    this.loading.set(true);
    this.error.set(null);
    this.completeStatusMsg.set('');
    this.inlineTocOpen.set(false);
    this.activeVideoSeek.set(null);
    this.scrollRatio.set(0);

    try {
      const detail = await this.content.loadNote(slug);
      if (seq !== this.loadSeq) return;

      this.note.set(detail);
      this.loading.set(false);

      this.shell.setNavigationContext(
        [
          { label: 'Dashboard', route: '/' },
          { label: `${detail.meta.moduleNumber} ${detail.meta.moduleTitle}`, route: `/modules/${detail.meta.moduleSlug}` },
          { label: `${detail.meta.numberLabel}. ${detail.meta.title}`, route: null },
        ],
        detail.meta.moduleSlug,
        detail.meta.slug
      );

      const savedPct = this.store.getSavedScrollPct(slug);
      this.resumePromptPct.set(savedPct > 8 && savedPct < 95 ? savedPct : 0);
      this.store.updateNoteProgress(slug, savedPct);
      this.lastPersistedScrollPct = savedPct;

      if (detail.meta.exampleIds.length > 0) {
        Promise.all(detail.meta.exampleIds.map((exSlug) => this.content.loadExample(exSlug)))
          .then((loadedExamples) => {
            if (seq !== this.loadSeq) return;
            this.linkedExamples.set(loadedExamples);
          })
          .catch(() => {
            this.linkedExamples.set([]);
          });
      } else {
        this.linkedExamples.set([]);
      }

      queueMicrotask(() => this.setupScrollSpy());
    } catch (err: unknown) {
      if (seq !== this.loadSeq) return;
      this.note.set(null);
      this.loading.set(false);
      this.error.set(err instanceof Error ? err.message : 'Unable to load guide.');
    }
  }

  retryLoad(): void {
    void this.loadNoteData(this.slug());
  }

  @HostListener('window:scroll')
  onWindowScroll(): void {
    if (this.rafPending || typeof window === 'undefined' || this.loading()) return;
    this.rafPending = true;
    requestAnimationFrame(() => {
      this.rafPending = false;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      this.scrollRatio.set(ratio);
      const pct = Math.round(ratio * 100);
      if (pct <= 0) return;

      const currentSlug = this.slug();
      this.activeScrollSlug = currentSlug;
      this.pendingScrollPct = pct;

      if (this.lastPersistedScrollPct < 0 || Math.abs(pct - this.lastPersistedScrollPct) >= 5) {
        this.flushPendingScrollSave();
        return;
      }

      if (this.scrollPersistTimer !== null) {
        clearTimeout(this.scrollPersistTimer);
      }
      this.scrollPersistTimer = setTimeout(() => {
        this.flushPendingScrollSave();
      }, 300);
    });
  }

  @HostListener('document:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (this.shell.searchOpen() || this.shell.drawerOpen()) return;
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return;

    const key = event.key.toLowerCase();
    if (key === 'j' || event.key === 'ArrowRight') {
      const next = this.nextNote();
      if (next) {
        event.preventDefault();
        void this.router.navigate(['/notes', next.slug]);
      }
    } else if (key === 'k' || event.key === 'ArrowLeft') {
      const prev = this.prevNote();
      if (prev) {
        event.preventDefault();
        void this.router.navigate(['/notes', prev.slug]);
      }
    } else if (key === 'b') {
      event.preventDefault();
      this.store.toggleBookmark(this.slug());
    } else if (key === 'c') {
      event.preventDefault();
      this.toggleCompleteWithFeedback();
    }
  }

  private setupScrollSpy(): void {
    this.disconnectObserver();
    const container = this.proseRoot()?.nativeElement;
    if (!container || typeof IntersectionObserver === 'undefined') return;

    const headings = [...container.querySelectorAll<HTMLElement>('h2[id], h3[id], section[id]')];
    if (!headings.length) return;
    if (!this.activeHeadingId()) {
      this.activeHeadingId.set(headings[0].id);
    }

    this.intersectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            this.activeHeadingId.set(entry.target.id);
            break;
          }
        }
      },
      { rootMargin: '-72px 0px -70% 0px', threshold: 0.05 }
    );

    for (const h of headings) {
      this.intersectionObserver.observe(h);
    }
  }

  private disconnectObserver(): void {
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = null;
  }

  resumeReading(): void {
    const pct = this.resumePromptPct();
    if (pct <= 0 || typeof window === 'undefined') return;
    const doc = document.documentElement;
    const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
    window.scrollTo({ top: Math.round((pct / 100) * maxScroll), behavior: 'smooth' });
    this.resumePromptPct.set(0);
  }

  scrollToHeading(id: string): void {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.activeHeadingId.set(id);
    }
    this.inlineTocOpen.set(false);
    this.closeMobileToc();
  }

  onProseClick(event: MouseEvent): void {
    const anchor = (event.target as HTMLElement | null)?.closest('a');
    if (!anchor) return;
    const internal = anchor.getAttribute('data-internal-link');
    const href = anchor.getAttribute('href');
    if (internal) {
      event.preventDefault();
      void this.router.navigateByUrl(internal);
      return;
    }
    if (href?.startsWith('#')) {
      event.preventDefault();
      this.scrollToHeading(href.slice(1));
    }
  }

  toggleCompleteWithFeedback(): void {
    const nowDone = this.store.toggleComplete(this.slug());
    this.completeStatusMsg.set(nowDone ? 'Marked guide complete.' : 'Marked guide incomplete.');
  }

  markCompleteAndContinue(): void {
    this.store.markComplete(this.slug());
    this.completeStatusMsg.set('Guide completed.');
    const next = this.nextNote();
    if (next) {
      void this.router.navigate(['/notes', next.slug]);
    }
  }

  async copyNoteLink(): Promise<void> {
    try {
      await navigator.clipboard.writeText(window.location.href);
      this.copiedLink.set(true);
      setTimeout(() => this.copiedLink.set(false), 1800);
    } catch {
      this.copiedLink.set(false);
    }
  }

  seekVideo(seconds: number): void {
    const v = this.note()?.meta.video;
    if (!v) return;
    if (v.provider === 'youtube') {
      this.activeVideoSeek.set(seconds);
    } else {
      const el = this.videoEl()?.nativeElement;
      if (el) {
        el.currentTime = seconds;
        void el.play().catch(() => undefined);
      }
    }
  }

  openMobileToc(): void {
    this.tocSheet()?.nativeElement.showModal();
  }

  closeMobileToc(): void {
    const dialog = this.tocSheet()?.nativeElement;
    if (dialog?.open) dialog.close();
  }

  onTocBackdropClick(event: MouseEvent): void {
    if (event.target === this.tocSheet()?.nativeElement) {
      this.closeMobileToc();
    }
  }

  formatSeconds(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }
}
