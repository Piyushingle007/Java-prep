import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { JavaExample } from '../../core/models/study.models';
import { ContentDataService } from '../../core/services/content-data.service';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { StudyStoreService } from '../../core/services/study-store.service';
import { CodeBlockComponent } from '../../shared/components/code-block/code-block.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-examples-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, CodeBlockComponent],
  templateUrl: './examples.page.html',
  styleUrl: './examples.page.scss',
})
export class ExamplesPage implements OnInit {
  protected readonly content = inject(ContentDataService);
  protected readonly store = inject(StudyStoreService);
  private readonly shell = inject(ShellUiService);
  private readonly titleService = inject(Title);

  readonly slug = input<string>('');

  readonly examples = signal<JavaExample[]>([]);
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);

  readonly query = signal<string>('');
  readonly moduleFilter = signal<string>('all');
  readonly pinnedOnly = signal<boolean>(false);
  readonly copiedCmdId = signal<string | null>(null);
  readonly selectedExampleDetail = signal<JavaExample | null>(null);

  readonly selectedExample = computed<JavaExample | null>(() => {
    const s = this.slug();
    if (!s) return null;
    const detail = this.selectedExampleDetail();
    if (detail && (detail.slug === s || detail.id === s)) return detail;
    return this.examples().find((ex) => ex.slug === s || ex.id === s) ?? null;
  });

  readonly filteredExamples = computed<JavaExample[]>(() => {
    const q = this.query().trim().toLowerCase();
    const mod = this.moduleFilter();
    const onlyPinned = this.pinnedOnly();
    const pinnedSet = this.store.pinnedExampleSet();

    return this.examples().filter((ex) => {
      if (mod !== 'all' && ex.moduleSlug !== mod) return false;
      if (onlyPinned && !pinnedSet.has(ex.id)) return false;
      if (!q) return true;
      return (
        ex.className.toLowerCase().includes(q) ||
        ex.fileName.toLowerCase().includes(q) ||
        ex.packageName.toLowerCase().includes(q) ||
        ex.expectedOutputSummary.toLowerCase().includes(q) ||
        ex.moduleTitle.toLowerCase().includes(q) ||
        (ex.noteTitle?.toLowerCase().includes(q) ?? false)
      );
    });
  });

  constructor() {
    effect(() => {
      const sel = this.selectedExample();
      if (sel) {
        this.shell.setNavigationContext([
          { label: 'Java examples', route: '/examples' },
          { label: sel.className, route: null },
        ]);
        this.titleService.setTitle(`${sel.className} — Runnable Java Examples`);
        if (!sel.code) {
          this.content
            .loadExample(sel.slug)
            .then((full) => {
              if (this.slug() === full.slug || this.slug() === full.id) {
                this.selectedExampleDetail.set(full);
              }
            })
            .catch(() => undefined);
        }
      } else {
        this.selectedExampleDetail.set(null);
        this.shell.setNavigationContext([{ label: 'Java examples', route: null }]);
        this.titleService.setTitle('Runnable Java Examples — Core Java Interview Studio');
      }
    });
  }

  ngOnInit(): void {
    this.loadExamplesPool();
  }

  loadExamplesPool(): void {
    this.loading.set(true);
    this.error.set(null);
    this.content
      .loadExamples()
      .then((list) => {
        this.examples.set(list);
        this.loading.set(false);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Unable to load runnable examples.';
        this.error.set(msg);
        this.loading.set(false);
      });
  }

  onQueryInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  onModuleChange(event: Event): void {
    this.moduleFilter.set((event.target as HTMLSelectElement).value);
  }

  async copyCommand(key: string, text: string): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(text);
      this.copiedCmdId.set(key);
      setTimeout(() => {
        if (this.copiedCmdId() === key) this.copiedCmdId.set(null);
      }, 1500);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  }
}
