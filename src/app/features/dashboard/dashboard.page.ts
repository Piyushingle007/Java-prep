import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { InterviewQuestion, ModuleSummary, NoteMeta } from '../../core/models/study.models';
import { ContentDataService } from '../../core/services/content-data.service';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { HeatmapDayCell, StudyStoreService, WeakModuleStat } from '../../core/services/study-store.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { formatStudyDate, getTimeGreeting, groupHeatmapWeeks } from './dashboard-utils';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage implements OnInit {
  protected readonly content = inject(ContentDataService);
  protected readonly store = inject(StudyStoreService);
  private readonly shell = inject(ShellUiService);
  private readonly titleService = inject(Title);

  readonly greeting = getTimeGreeting();
  readonly todayLabel = formatStudyDate();

  readonly questions = signal<InterviewQuestion[]>([]);
  readonly selectedHeatCell = signal<HeatmapDayCell | null>(null);
  readonly animatedCompletedCount = signal<number>(0);

  readonly resumeTarget = computed<{ note: NoteMeta; pct: number; isNew: boolean } | null>(() => {
    const manifest = this.content.manifest();
    if (!manifest || manifest.notes.length === 0) return null;
    const last = this.store.lastRead();
    if (last) {
      const match = manifest.notes.find((n) => n.slug === last.slug);
      if (match) {
        return { note: match, pct: last.scrollPct, isNew: false };
      }
    }
    const doneMap = this.store.completedNotes();
    const firstPending = manifest.notes.find((n) => !doneMap[n.slug]) ?? manifest.notes[0];
    return { note: firstPending, pct: 0, isNew: true };
  });

  readonly overallRatio = computed<number>(() => {
    const total = this.content.manifest()?.stats.totalGuides ?? 72;
    return total > 0 ? this.store.completedCount() / total : 0;
  });

  readonly overallPct = computed<number>(() => Math.round(this.overallRatio() * 100));

  readonly ringDashOffset = computed<number>(() => {
    const circumference = 251.33;
    return circumference * (1 - this.overallRatio());
  });

  readonly checklistDoneCount = computed<number>(
    () => Object.values(this.store.checklistCompleted()).filter(Boolean).length
  );

  readonly heatmapWeeks = computed(() => groupHeatmapWeeks(this.store.heatmapDays()));

  readonly total84DayActions = computed(() =>
    this.store.heatmapDays().reduce((sum, cell) => sum + cell.count, 0)
  );

  readonly activeHeatReadout = computed<string>(() => {
    const sel = this.selectedHeatCell();
    if (sel) {
      return `${sel.label}: ${sel.count} study ${sel.count === 1 ? 'action' : 'actions'}`;
    }
    return `${this.total84DayActions()} recorded study actions in the last 12 weeks`;
  });

  readonly weakestModules = computed<WeakModuleStat[]>(() => {
    const manifest = this.content.manifest();
    const qs = this.questions();
    if (!manifest || qs.length === 0) return [];
    return this.store.getWeakestModules(manifest.modules, qs);
  });

  readonly dueNotes = computed<NoteMeta[]>(() => {
    const manifest = this.content.manifest();
    if (!manifest) return [];
    return this.store.getNotesDueForRevision(manifest.notes).slice(0, 5);
  });

  private didCountUp = false;

  constructor() {
    this.shell.setNavigationContext([{ label: 'Dashboard', route: null }]);
    this.titleService.setTitle('Dashboard — Core Java Interview Studio');

    effect(() => {
      const target = this.store.completedCount();
      if (!this.didCountUp) {
        this.didCountUp = true;
        this.runCountUpOnce(target);
      } else {
        this.animatedCompletedCount.set(target);
      }
    });
  }

  ngOnInit(): void {
    const hasWeakRatings = Object.values(this.store.flashcardRatings()).some(
      (r) => r.rating === 'missed' || r.rating === 'unsure'
    );
    if (hasWeakRatings) {
      this.content
        .loadQuestions()
        .then((qs) => this.questions.set(qs))
        .catch(() => undefined);
    }
  }

  private runCountUpOnce(target: number): void {
    const reduce =
      this.store.settings().reduceMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    if (reduce || target <= 0 || typeof requestAnimationFrame === 'undefined') {
      this.animatedCompletedCount.set(target);
      return;
    }

    const start = performance.now();
    const duration = 380;
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      this.animatedCompletedCount.set(Math.round(target * progress));
      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };
    requestAnimationFrame(step);
  }

  moduleDoneCount(mod: ModuleSummary): number {
    const done = this.store.completedNotes();
    return mod.guideSlugs.filter((slug) => !!done[slug]).length;
  }

  moduleProgressRatio(mod: ModuleSummary): number {
    return mod.noteCount > 0 ? this.moduleDoneCount(mod) / mod.noteCount : 0;
  }

  daysSinceCompleted(slug: string): number {
    const ts = this.store.completedNotes()[slug];
    if (!ts) return 0;
    return Math.max(1, Math.floor((Date.now() - ts) / 86_400_000));
  }

  sumWeekActions(cells: readonly HeatmapDayCell[]): number {
    return cells.reduce((acc, cell) => acc + cell.count, 0);
  }
}
