import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  CoverageChecklistGuide,
  StudyPlanBundle,
  StudyTrack,
  StudyTrackDay,
} from '../../core/models/study.models';
import { ContentDataService } from '../../core/services/content-data.service';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { StudyStoreService } from '../../core/services/study-store.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

type PlanTab = 'tracks' | 'rounds' | 'checklist';
type TrackId = 'track-a' | 'track-b' | 'track-c';

export interface TrackDayGroup {
  groupTitle: string;
  days: StudyTrackDay[];
}

@Component({
  selector: 'app-study-plan-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  templateUrl: './study-plan.page.html',
  styleUrl: './study-plan.page.scss',
})
export class StudyPlanPage implements OnInit, OnDestroy {
  protected readonly content = inject(ContentDataService);
  protected readonly store = inject(StudyStoreService);
  private readonly shell = inject(ShellUiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly titleService = inject(Title);

  private readonly queryParamMap = toSignal(this.route.queryParamMap);

  readonly bundle = signal<StudyPlanBundle | null>(null);
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);
  readonly checklistQuery = signal<string>('');
  readonly uncheckedOnly = signal<boolean>(false);
  private readonly renderedChecklistLimit = signal<number>(12);
  private checklistStreamRafId: number | null = null;

  readonly activeTab = computed<PlanTab>(() => {
    const raw = this.queryParamMap()?.get('tab');
    if (raw === 'rounds' || raw === 'checklist') return raw;
    return 'tracks';
  });

  readonly selectedTrackId = computed<TrackId>(() => {
    const raw = this.queryParamMap()?.get('track');
    if (raw === 'track-a' || raw === 'track-b' || raw === 'track-c') return raw;
    return 'track-b';
  });

  readonly activeTrack = computed<StudyTrack | null>(() => {
    const b = this.bundle();
    if (!b || b.tracks.length === 0) return null;
    return b.tracks.find((t) => t.id === this.selectedTrackId()) ?? b.tracks[0];
  });

  readonly trackDayGroups = computed<TrackDayGroup[]>(() => {
    const t = this.activeTrack();
    if (!t) return [];
    const groups: TrackDayGroup[] = [];
    for (const day of t.days) {
      const title = day.groupTitle || 'Schedule';
      const last = groups[groups.length - 1];
      if (last && last.groupTitle === title) {
        last.days.push(day);
      } else {
        groups.push({ groupTitle: title, days: [day] });
      }
    }
    return groups;
  });

  readonly trackDoneCount = computed<number>(() => {
    const t = this.activeTrack();
    if (!t) return 0;
    const map = this.store.studyPlanCompleted();
    return t.days.filter((d) => !!map[d.id]).length;
  });

  readonly trackRatio = computed<number>(() => {
    const t = this.activeTrack();
    if (!t || t.days.length === 0) return 0;
    return this.trackDoneCount() / t.days.length;
  });

  readonly nextRecommendedDayId = computed<string | null>(() => {
    const t = this.activeTrack();
    if (!t) return null;
    const map = this.store.studyPlanCompleted();
    return t.days.find((d) => !map[d.id])?.id ?? null;
  });

  readonly noteTitleMap = computed(() => {
    const m = this.content.manifest();
    const map = new Map<string, string>();
    if (!m) return map;
    for (const n of m.notes) {
      map.set(n.slug, `${n.numberLabel}. ${n.title}`);
    }
    return map;
  });

  readonly totalChecklistCount = computed<number>(() => {
    const b = this.bundle();
    if (!b) return 0;
    return b.checklistByGuide.reduce((sum, g) => sum + g.items.length, 0);
  });

  readonly checkedChecklistCount = computed<number>(() => {
    const b = this.bundle();
    if (!b) return 0;
    const checked = this.store.checklistCompleted();
    let total = 0;
    for (const g of b.checklistByGuide) {
      for (const item of g.items) {
        if (checked[item.id]) total++;
      }
    }
    return total;
  });

  readonly checklistRatio = computed<number>(() => {
    const total = this.totalChecklistCount();
    return total > 0 ? this.checkedChecklistCount() / total : 0;
  });

  readonly filteredChecklistGuides = computed<CoverageChecklistGuide[]>(() => {
    const b = this.bundle();
    if (!b) return [];
    const q = this.checklistQuery().trim().toLowerCase();
    const onlyUnchecked = this.uncheckedOnly();
    const checked = this.store.checklistCompleted();

    const result: CoverageChecklistGuide[] = [];
    for (const guide of b.checklistByGuide) {
      const guideMatches = !q || guide.guideTitle.toLowerCase().includes(q);
      const items = guide.items.filter((item) => {
        if (onlyUnchecked && checked[item.id]) return false;
        if (!q || guideMatches) return true;
        return item.text.toLowerCase().includes(q);
      });
      if (items.length > 0) {
        result.push({ ...guide, items });
      }
    }
    return result;
  });

  readonly visibleChecklistGuides = computed<CoverageChecklistGuide[]>(() => {
    const all = this.filteredChecklistGuides();
    if (this.checklistQuery().trim() || this.uncheckedOnly()) {
      return all;
    }
    return all.slice(0, this.renderedChecklistLimit());
  });

  constructor() {
    this.shell.setNavigationContext([{ label: 'Study plan', route: null }]);
    this.titleService.setTitle('Study Plan & Coverage — Core Java Interview Studio');

    effect(() => {
      const tab = this.activeTab();
      const total = this.filteredChecklistGuides().length;
      if (tab === 'checklist' && total > 0) {
        this.startChecklistStream(total);
      } else {
        this.cancelChecklistStream();
      }
    });
  }

  ngOnInit(): void {
    this.loadBundle();
  }

  ngOnDestroy(): void {
    this.cancelChecklistStream();
  }

  private cancelChecklistStream(): void {
    if (this.checklistStreamRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.checklistStreamRafId);
      this.checklistStreamRafId = null;
    }
  }

  private startChecklistStream(total: number): void {
    if (this.renderedChecklistLimit() >= total) return;
    this.cancelChecklistStream();
    if (typeof requestAnimationFrame !== 'function') {
      this.renderedChecklistLimit.set(Number.MAX_SAFE_INTEGER);
      return;
    }
    const step = () => {
      const next = this.renderedChecklistLimit() + 15;
      this.renderedChecklistLimit.set(next);
      if (next >= total) {
        this.checklistStreamRafId = null;
        return;
      }
      this.checklistStreamRafId = requestAnimationFrame(step);
    };
    this.checklistStreamRafId = requestAnimationFrame(step);
  }

  loadBundle(): void {
    this.loading.set(true);
    this.error.set(null);
    this.content
      .loadStudyPlan()
      .then((data) => {
        this.bundle.set(data);
        this.loading.set(false);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Unable to load study plan data.';
        this.error.set(msg);
        this.loading.set(false);
      });
  }

  setTab(tab: PlanTab): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  setTrack(track: TrackId): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { track },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  onChecklistQueryInput(event: Event): void {
    this.checklistQuery.set((event.target as HTMLInputElement).value);
  }

  guideLabel(slug: string): string {
    return this.noteTitleMap().get(slug) ?? slug;
  }
}
