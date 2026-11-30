import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { ContentDataService } from '../../../core/services/content-data.service';
import { StudyStoreService } from '../../../core/services/study-store.service';
import { SafeHtmlPipe } from '../../pipes/safe-html.pipe';
import { IconComponent } from '../icon/icon.component';
import {
  SUGGESTED_SEARCH_QUERIES,
  SearchHit,
  SearchResultGroups,
  StudySearchEngine,
} from './search-engine';

const EMPTY_RESULTS: SearchResultGroups = {
  notes: [],
  questions: [],
  examples: [],
  tags: [],
  flat: [],
  totalCount: 0,
};

@Component({
  selector: 'app-search-palette',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent, SafeHtmlPipe],
  template: `
    <dialog
      #dialogEl
      class="palette-dialog"
      aria-modal="true"
      aria-label="Search guides, interview Q&A, and Java examples"
    >
      <div class="palette-panel">
        <div class="palette-input-row">
          <app-icon name="search" [size]="18" />
          <input
            #inputEl
            type="search"
            class="palette-input"
            placeholder="Search 72 guides, 1,467 Q&As, 68 Java examples, tags..."
            autocomplete="off"
            spellcheck="false"
            [value]="query()"
            [attr.aria-activedescendant]="activeOptionId()"
            aria-label="Search study library"
            aria-controls="palette-listbox"
            (input)="onQueryInput($event)"
            (keydown)="onKeyDown($event)"
          />
          @if (query()) {
            <button
              type="button"
              class="btn btn--quiet"
              aria-label="Clear search query"
              (click)="clearQuery()"
            >
              Clear
            </button>
          }
          <button
            type="button"
            class="btn btn--quiet"
            aria-label="Close search"
            (click)="closePalette()"
          >
            <app-icon name="close" [size]="18" />
          </button>
        </div>

        <div id="palette-listbox" class="palette-body" role="listbox" aria-label="Search results">
          @if (loadingIndex()) {
            <div class="palette-state" aria-busy="true">
              <div class="skeleton-line"></div>
              <div class="skeleton-line"></div>
              <div class="skeleton-line"></div>
            </div>
          } @else if (loadError(); as err) {
            <div class="palette-state" role="alert">
              <p>{{ err }}</p>
              <button type="button" class="btn btn--primary" (click)="retryIndex()">
                Retry loading search index
              </button>
            </div>
          } @else if (!trimmedQuery()) {
            <div class="palette-empty-body">
              @if (store.recentSearches().length > 0) {
                <section class="palette-group">
                  <div class="palette-group__title">Recent searches</div>
                  <div class="palette-chip-row">
                    @for (recent of store.recentSearches(); track recent) {
                      <button
                        type="button"
                        class="btn palette-suggest-btn"
                        (click)="applySuggestion(recent)"
                      >
                        <app-icon name="clock" [size]="14" />
                        <span>{{ recent }}</span>
                      </button>
                    }
                  </div>
                </section>
              }

              <section class="palette-group">
                <div class="palette-group__title">High-yield topics</div>
                <div class="palette-chip-row">
                  @for (topic of suggestions; track topic) {
                    <button
                      type="button"
                      class="btn palette-suggest-btn"
                      (click)="applySuggestion(topic)"
                    >
                      <app-icon name="search" [size]="14" />
                      <span>{{ topic }}</span>
                    </button>
                  }
                </div>
              </section>
            </div>
          } @else if (results().totalCount === 0) {
            <div class="palette-state">
              <p class="palette-no-results">
                No guides, questions, or examples matched "{{ trimmedQuery() }}".
              </p>
              <div class="palette-chip-row">
                @for (topic of suggestions; track topic) {
                  <button
                    type="button"
                    class="btn palette-suggest-btn"
                    (click)="applySuggestion(topic)"
                  >
                    Try {{ topic }}
                  </button>
                }
              </div>
            </div>
          } @else {
            @if (results().notes.length > 0) {
              <section class="palette-group" aria-label="Topic guides">
                <div class="palette-group__title">Topic guides</div>
                @for (hit of results().notes; track hit.id) {
                  @let flatIdx = indexOfHit(hit.id);
                  <button
                    type="button"
                    role="option"
                    [id]="'palette-opt-' + hit.id"
                    class="palette-hit"
                    [class.palette-hit--active]="flatIdx === activeIndex()"
                    [attr.aria-selected]="flatIdx === activeIndex()"
                    (mouseenter)="activeIndex.set(flatIdx)"
                    (click)="selectHit(hit)"
                  >
                    <app-icon name="book" [size]="16" />
                    <span class="palette-hit__text">
                      <span class="palette-hit__title" [innerHTML]="hit.titleHtml | safeHtml"></span>
                      <span
                        class="palette-hit__sub"
                        [innerHTML]="hit.subtitleHtml | safeHtml"
                      ></span>
                    </span>
                    <span class="chip palette-hit__meta">{{ hit.metaText }}</span>
                  </button>
                }
              </section>
            }

            @if (results().questions.length > 0) {
              <section class="palette-group" aria-label="Interview Q&A">
                <div class="palette-group__title">Interview Q&amp;A</div>
                @for (hit of results().questions; track hit.id) {
                  @let flatIdx = indexOfHit(hit.id);
                  <button
                    type="button"
                    role="option"
                    [id]="'palette-opt-' + hit.id"
                    class="palette-hit"
                    [class.palette-hit--active]="flatIdx === activeIndex()"
                    [attr.aria-selected]="flatIdx === activeIndex()"
                    (mouseenter)="activeIndex.set(flatIdx)"
                    (click)="selectHit(hit)"
                  >
                    <app-icon name="cards" [size]="16" />
                    <span class="palette-hit__text">
                      <span class="palette-hit__title" [innerHTML]="hit.titleHtml | safeHtml"></span>
                      <span
                        class="palette-hit__sub"
                        [innerHTML]="hit.subtitleHtml | safeHtml"
                      ></span>
                    </span>
                    <span class="chip palette-hit__meta">{{ hit.metaText }}</span>
                  </button>
                }
              </section>
            }

            @if (results().examples.length > 0) {
              <section class="palette-group" aria-label="Runnable Java examples">
                <div class="palette-group__title">Runnable Java examples</div>
                @for (hit of results().examples; track hit.id) {
                  @let flatIdx = indexOfHit(hit.id);
                  <button
                    type="button"
                    role="option"
                    [id]="'palette-opt-' + hit.id"
                    class="palette-hit"
                    [class.palette-hit--active]="flatIdx === activeIndex()"
                    [attr.aria-selected]="flatIdx === activeIndex()"
                    (mouseenter)="activeIndex.set(flatIdx)"
                    (click)="selectHit(hit)"
                  >
                    <app-icon name="code" [size]="16" />
                    <span class="palette-hit__text">
                      <span class="palette-hit__title" [innerHTML]="hit.titleHtml | safeHtml"></span>
                      <span
                        class="palette-hit__sub"
                        [innerHTML]="hit.subtitleHtml | safeHtml"
                      ></span>
                    </span>
                    <span class="chip palette-hit__meta num">{{ hit.metaText }}</span>
                  </button>
                }
              </section>
            }

            @if (results().tags.length > 0) {
              <section class="palette-group" aria-label="Tags">
                <div class="palette-group__title">Tags</div>
                @for (hit of results().tags; track hit.id) {
                  @let flatIdx = indexOfHit(hit.id);
                  <button
                    type="button"
                    role="option"
                    [id]="'palette-opt-' + hit.id"
                    class="palette-hit"
                    [class.palette-hit--active]="flatIdx === activeIndex()"
                    [attr.aria-selected]="flatIdx === activeIndex()"
                    (mouseenter)="activeIndex.set(flatIdx)"
                    (click)="selectHit(hit)"
                  >
                    <app-icon name="link" [size]="16" />
                    <span class="palette-hit__text">
                      <span class="palette-hit__title" [innerHTML]="hit.titleHtml | safeHtml"></span>
                      <span
                        class="palette-hit__sub"
                        [innerHTML]="hit.subtitleHtml | safeHtml"
                      ></span>
                    </span>
                    <span class="chip palette-hit__meta">{{ hit.metaText }}</span>
                  </button>
                }
              </section>
            }
          }
        </div>

        <div class="palette-footer">
          <span>Up and down arrows move</span>
          <span>Enter opens</span>
          <span>Escape closes</span>
        </div>
      </div>
    </dialog>
  `,
  styles: `
    .palette-dialog {
      width: min(720px, calc(100% - 24px));
      margin: min(10vh, 72px) auto auto;
      padding: 0;
      border: var(--rule-hair) solid var(--color-rule);
      border-radius: var(--radius-container);
      background: var(--color-paper-2);
      color: var(--color-ink);
      box-shadow: var(--shadow-modal);
    }

    .palette-dialog::backdrop {
      background: var(--color-backdrop);
    }

    .palette-panel {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr) auto;
      max-height: min(78vh, 660px);
    }

    .palette-input-row {
      display: flex;
      align-items: center;
      gap: var(--space-sm);
      padding: var(--space-sm) var(--space-md);
      border-bottom: var(--rule-hair) solid var(--color-rule);
      color: var(--color-muted);
    }

    .palette-input {
      flex: 1;
      min-width: 0;
      min-height: 40px;
      border: 0;
      background: transparent;
      color: var(--color-ink);
      font-family: var(--font-body);
      font-size: var(--text-md);
      outline: none;
    }

    .palette-input:focus-visible {
      outline: none;
    }

    .palette-body {
      overflow-y: auto;
      padding: var(--space-sm) var(--space-md) var(--space-md);
      display: grid;
      gap: var(--space-md);
    }

    .palette-state,
    .palette-empty-body {
      display: grid;
      gap: var(--space-md);
      padding: var(--space-md) 0;
    }

    .palette-no-results {
      margin: 0;
      color: var(--color-ink-2);
    }

    .palette-group {
      display: grid;
      gap: var(--space-2xs);
    }

    .palette-group__title {
      font-size: var(--text-xs);
      font-weight: 600;
      color: var(--color-muted);
      padding: var(--space-2xs) var(--space-xs);
    }

    .palette-chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-xs);
      padding: 0 var(--space-xs);
    }

    .palette-suggest-btn {
      min-height: 36px;
      font-size: var(--text-xs);
    }

    .palette-hit {
      width: 100%;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: var(--space-sm);
      padding: var(--space-sm);
      border: var(--rule-hair) solid transparent;
      border-radius: var(--radius-sm);
      background: transparent;
      color: var(--color-ink);
      text-align: left;
      cursor: pointer;
    }

    .palette-hit--active {
      background: var(--color-accent-soft);
      border-color: var(--color-accent);
    }

    .palette-hit__text {
      display: grid;
      gap: 2px;
      min-width: 0;
    }

    .palette-hit__title {
      font-weight: 600;
      font-size: var(--text-sm);
      color: var(--color-ink);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .palette-hit__sub {
      font-size: var(--text-xs);
      color: var(--color-muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .palette-hit__meta {
      max-width: 160px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .palette-footer {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-md);
      padding: var(--space-xs) var(--space-md);
      border-top: var(--rule-hair) solid var(--color-rule);
      font-size: var(--text-xs);
      color: var(--color-muted);
    }
  `,
})
export class SearchPaletteComponent {
  private readonly content = inject(ContentDataService);
  protected readonly store = inject(StudyStoreService);
  private readonly router = inject(Router);

  readonly closed = output<void>();

  private readonly dialogEl = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  private readonly inputEl = viewChild<ElementRef<HTMLInputElement>>('inputEl');

  readonly suggestions = SUGGESTED_SEARCH_QUERIES;
  readonly query = signal<string>('');
  readonly loadingIndex = signal<boolean>(true);
  readonly loadError = signal<string | null>(null);
  readonly activeIndex = signal<number>(0);

  private readonly engineSignal = signal<StudySearchEngine | null>(null);

  readonly trimmedQuery = computed(() => this.query().trim());

  readonly results = computed<SearchResultGroups>(() => {
    const engine = this.engineSignal();
    const q = this.trimmedQuery();
    if (!engine || !q) return EMPTY_RESULTS;
    return engine.search(q);
  });

  readonly activeOptionId = computed(() => {
    const list = this.results().flat;
    const hit = list[this.activeIndex()];
    return hit ? `palette-opt-${hit.id}` : null;
  });

  constructor() {
    this.fetchSearchIndex();

    effect((onCleanup) => {
      const dialog = this.dialogEl()?.nativeElement;
      if (!dialog) return;

      if (!dialog.open) {
        dialog.showModal();
      }
      queueMicrotask(() => this.inputEl()?.nativeElement.focus());

      const handleCancel = (ev: Event) => {
        ev.preventDefault();
        this.closePalette();
      };
      const handleBackdropClick = (ev: MouseEvent) => {
        if (ev.target === dialog) {
          this.closePalette();
        }
      };

      dialog.addEventListener('cancel', handleCancel);
      dialog.addEventListener('click', handleBackdropClick);
      onCleanup(() => {
        dialog.removeEventListener('cancel', handleCancel);
        dialog.removeEventListener('click', handleBackdropClick);
        if (dialog.open) {
          dialog.close();
        }
      });
    });
  }

  private fetchSearchIndex(): void {
    this.loadingIndex.set(true);
    this.loadError.set(null);
    this.content
      .loadSearchIndex()
      .then((bundle) => {
        this.engineSignal.set(new StudySearchEngine(bundle));
        this.loadingIndex.set(false);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Unable to load search index.';
        this.loadError.set(msg);
        this.loadingIndex.set(false);
      });
  }

  retryIndex(): void {
    this.fetchSearchIndex();
  }

  onQueryInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.activeIndex.set(0);
  }

  clearQuery(): void {
    this.query.set('');
    this.activeIndex.set(0);
    this.inputEl()?.nativeElement.focus();
  }

  applySuggestion(term: string): void {
    this.query.set(term);
    this.activeIndex.set(0);
    this.inputEl()?.nativeElement.focus();
  }

  indexOfHit(hitId: string): number {
    return this.results().flat.findIndex((item) => item.id === hitId);
  }

  onKeyDown(event: KeyboardEvent): void {
    const flat = this.results().flat;
    if (event.key === 'Escape') {
      event.preventDefault();
      this.closePalette();
      return;
    }
    if (flat.length === 0) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = (this.activeIndex() + 1) % flat.length;
      this.activeIndex.set(next);
      this.scrollActiveIntoView(flat[next]);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prev = (this.activeIndex() - 1 + flat.length) % flat.length;
      this.activeIndex.set(prev);
      this.scrollActiveIntoView(flat[prev]);
    } else if (event.key === 'Enter') {
      const chosen = flat[this.activeIndex()];
      if (chosen) {
        event.preventDefault();
        this.selectHit(chosen);
      }
    }
  }

  private scrollActiveIntoView(hit: SearchHit | undefined): void {
    if (!hit || typeof document === 'undefined') return;
    queueMicrotask(() => {
      const el = document.getElementById(`palette-opt-${hit.id}`);
      el?.scrollIntoView({ block: 'nearest' });
    });
  }

  selectHit(hit: SearchHit): void {
    const q = this.trimmedQuery();
    if (q) {
      this.store.addRecentSearch(q);
    }
    this.closePalette();
    void this.router.navigate(hit.route, {
      queryParams: hit.queryParams,
      fragment: hit.fragment,
    });
  }

  closePalette(): void {
    const dialog = this.dialogEl()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
    this.closed.emit();
  }
}
