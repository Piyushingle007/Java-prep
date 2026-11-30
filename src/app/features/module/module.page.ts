import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  DifficultyTier,
  ModuleSummary,
  NoteMeta,
  NoteSortOption,
  NoteStatusFilter,
} from '../../core/models/study.models';
import { ContentDataService } from '../../core/services/content-data.service';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { StudyStoreService } from '../../core/services/study-store.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import {
  filterAndSortModuleNotes,
  normalizeDifficultyParam,
  normalizeSortParam,
  normalizeStatusParam,
} from './module-filter';

@Component({
  selector: 'app-module-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  templateUrl: './module.page.html',
  styleUrl: './module.page.scss',
})
export class ModulePage {
  protected readonly content = inject(ContentDataService);
  protected readonly store = inject(StudyStoreService);
  private readonly shell = inject(ShellUiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly titleService = inject(Title);

  readonly moduleSlug = input.required<string>();

  private readonly queryParamMap = toSignal(this.route.queryParamMap);

  readonly difficulties: readonly (DifficultyTier | 'all')[] = [
    'all',
    'Core',
    'Intermediate',
    'Advanced',
    'Expert / Staff',
  ];

  readonly difficultyFilter = computed<DifficultyTier | 'all'>(() =>
    normalizeDifficultyParam(this.queryParamMap()?.get('difficulty') ?? undefined)
  );

  readonly tagFilter = computed<string>(
    () => this.queryParamMap()?.get('tag') ?? 'all'
  );

  readonly statusFilter = computed<NoteStatusFilter>(() =>
    normalizeStatusParam(this.queryParamMap()?.get('status') ?? undefined)
  );

  readonly sortOption = computed<NoteSortOption>(() =>
    normalizeSortParam(this.queryParamMap()?.get('sort') ?? undefined)
  );

  readonly currentModule = computed<ModuleSummary | null>(() => {
    const manifest = this.content.manifest();
    const slug = this.moduleSlug();
    if (!manifest) return null;
    return manifest.modules.find((m) => m.slug === slug) ?? null;
  });

  readonly moduleNotes = computed<NoteMeta[]>(() => {
    const manifest = this.content.manifest();
    const mod = this.currentModule();
    if (!manifest || !mod) return [];
    const slugSet = new Set(mod.guideSlugs);
    return manifest.notes
      .filter((n) => slugSet.has(n.slug))
      .sort((a, b) => a.number - b.number);
  });

  readonly availableTags = computed<string[]>(() => {
    const counts = new Map<string, number>();
    for (const note of this.moduleNotes()) {
      for (const tag of note.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    const active = this.tagFilter();
    if (active !== 'all' && !counts.has(active)) {
      counts.set(active, 0);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([tag]) => tag);
  });

  readonly filteredNotes = computed<NoteMeta[]>(() => {
    const completedSet = new Set(Object.keys(this.store.completedNotes()));
    return filterAndSortModuleNotes(
      this.moduleNotes(),
      {
        difficulty: this.difficultyFilter(),
        tag: this.tagFilter(),
        status: this.statusFilter(),
        sort: this.sortOption(),
      },
      completedSet,
      this.store.bookmarkedSet()
    );
  });

  readonly hasActiveFilters = computed(
    () =>
      this.difficultyFilter() !== 'all' ||
      this.tagFilter() !== 'all' ||
      this.statusFilter() !== 'all' ||
      this.sortOption() !== 'order'
  );

  readonly completedInModule = computed<number>(() => {
    const doneMap = this.store.completedNotes();
    return this.moduleNotes().filter((n) => !!doneMap[n.slug]).length;
  });

  readonly moduleProgressRatio = computed<number>(() => {
    const total = this.moduleNotes().length;
    return total > 0 ? this.completedInModule() / total : 0;
  });

  constructor() {
    effect(() => {
      const mod = this.currentModule();
      if (mod) {
        this.shell.setNavigationContext(
          [
            { label: 'Home', route: '/' },
            { label: `${mod.number} ${mod.shortTitle}`, route: null },
          ],
          mod.slug
        );
        this.titleService.setTitle(`Module ${mod.number}: ${mod.shortTitle} — Core Java Interview Studio`);
      } else if (!this.content.manifestLoading()) {
        this.shell.setNavigationContext([
          { label: 'Home', route: '/' },
          { label: 'Module catalog', route: null },
        ]);
        this.titleService.setTitle('Module catalog — Core Java Interview Studio');
      }
    });
  }

  updateQueryParam(key: 'difficulty' | 'tag' | 'status' | 'sort', value: string): void {
    const nextValue =
      (key === 'difficulty' && value === 'all') ||
      (key === 'tag' && value === 'all') ||
      (key === 'status' && value === 'all') ||
      (key === 'sort' && value === 'order')
        ? null
        : value;

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { [key]: nextValue },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  onDifficultyChange(event: Event): void {
    this.updateQueryParam('difficulty', (event.target as HTMLSelectElement).value);
  }

  onTagChange(event: Event): void {
    this.updateQueryParam('tag', (event.target as HTMLSelectElement).value);
  }

  onStatusChange(event: Event): void {
    this.updateQueryParam('status', (event.target as HTMLSelectElement).value);
  }

  onSortChange(event: Event): void {
    this.updateQueryParam('sort', (event.target as HTMLSelectElement).value);
  }

  resetFilters(): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {},
      replaceUrl: true,
    });
  }

  formatHoursOrMinutes(totalMinutes: number): string {
    const hrs = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    if (hrs === 0) return `${mins} min`;
    return mins === 0 ? `${hrs} hr` : `${hrs} hr ${mins} min`;
  }
}
