import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import {
  CheatSheetSection,
  RevisionBox,
  RevisionBundle,
} from '../../core/models/study.models';
import { ContentDataService } from '../../core/services/content-data.service';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { SafeHtmlPipe } from '../../shared/pipes/safe-html.pipe';

interface RevisionModuleGroup {
  moduleSlug: string;
  moduleNumber: string;
  moduleTitle: string;
  boxes: RevisionBox[];
}

@Component({
  selector: 'app-revision-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, IconComponent, SafeHtmlPipe],
  templateUrl: './revision.page.html',
  styleUrl: './revision.page.scss',
})
export class RevisionPage implements OnInit, OnDestroy {
  protected readonly content = inject(ContentDataService);
  private readonly shell = inject(ShellUiService);
  private readonly titleService = inject(Title);

  readonly bundle = signal<RevisionBundle | null>(null);
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);

  readonly query = signal<string>('');
  readonly moduleFilter = signal<string>('all');
  readonly compactMode = signal<boolean>(false);

  private readonly renderedGroupLimit = signal<number>(2);
  private readonly extrasReady = signal<boolean>(false);
  private streamRafId: number | null = null;
  private boxHaystacks = new Map<string, string>();
  private cheatHaystacks = new Map<string, string>();
  private gotchaHaystacks = new Map<string, string>();

  readonly groupedBoxes = computed<RevisionModuleGroup[]>(() => {
    const b = this.bundle();
    if (!b) return [];
    const q = this.query().trim().toLowerCase();
    const modFilter = this.moduleFilter();

    const byModule = new Map<string, RevisionModuleGroup>();
    for (const box of b.boxes) {
      if (modFilter !== 'all' && box.moduleSlug !== modFilter) continue;

      if (q) {
        const hay = this.boxHaystacks.get(box.noteSlug) ?? '';
        if (!hay.includes(q)) continue;
      }

      let grp = byModule.get(box.moduleSlug);
      if (!grp) {
        grp = {
          moduleSlug: box.moduleSlug,
          moduleNumber: box.moduleNumber,
          moduleTitle: box.moduleTitle,
          boxes: [],
        };
        byModule.set(box.moduleSlug, grp);
      }
      grp.boxes.push(box);
    }

    return [...byModule.values()].sort((a, bGrp) =>
      a.moduleNumber.localeCompare(bGrp.moduleNumber)
    );
  });

  readonly visibleGroupedBoxes = computed<RevisionModuleGroup[]>(() => {
    const all = this.groupedBoxes();
    if (this.query().trim() || this.moduleFilter() !== 'all') {
      return all;
    }
    return all.slice(0, this.renderedGroupLimit());
  });

  readonly filteredCheatSheets = computed<CheatSheetSection[]>(() => {
    const b = this.bundle();
    if (!b) return [];
    if (this.moduleFilter() !== 'all') return [];
    const q = this.query().trim().toLowerCase();
    if (!q) {
      return this.extrasReady() ? b.cheatSheets : [];
    }
    return b.cheatSheets.filter(
      (cs) => (this.cheatHaystacks.get(cs.id) ?? '').includes(q)
    );
  });

  readonly filteredGotchas = computed(() => {
    const b = this.bundle();
    if (!b || this.moduleFilter() !== 'all') return [];
    const q = this.query().trim().toLowerCase();
    if (!q) {
      return this.extrasReady() ? b.topGotchasItems : [];
    }
    return b.topGotchasItems.filter(
      (item) => (this.gotchaHaystacks.get(item.id) ?? '').includes(q)
    );
  });

  readonly showFallbackGotchas = computed<boolean>(
    () => this.extrasReady() && !this.query().trim() && this.moduleFilter() === 'all'
  );

  constructor() {
    this.shell.setNavigationContext([{ label: 'Revision sheet', route: null }]);
    this.titleService.setTitle('Revision Cheat Sheet — Core Java Interview Studio');
  }

  ngOnInit(): void {
    this.loadBundle();
  }

  ngOnDestroy(): void {
    this.cancelStream();
  }

  private cancelStream(): void {
    if (this.streamRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.streamRafId);
      this.streamRafId = null;
    }
  }

  private indexBundle(data: RevisionBundle): void {
    const boxMap = new Map<string, string>();
    for (const box of data.boxes) {
      boxMap.set(
        box.noteSlug,
        [
          box.noteTitle,
          box.moduleTitle,
          ...box.summaryBullets,
          ...box.checklistItems.map((i) => i.rawText),
        ]
          .join(' ')
          .toLowerCase()
      );
    }
    this.boxHaystacks = boxMap;

    const cheatMap = new Map<string, string>();
    for (const cs of data.cheatSheets) {
      cheatMap.set(cs.id, `${cs.title} ${cs.html}`.toLowerCase());
    }
    this.cheatHaystacks = cheatMap;

    const gotchaMap = new Map<string, string>();
    for (const g of data.topGotchasItems) {
      gotchaMap.set(g.id, `${g.title} ${g.html}`.toLowerCase());
    }
    this.gotchaHaystacks = gotchaMap;
  }

  private startProgressiveStream(totalGroups: number): void {
    this.cancelStream();
    this.renderedGroupLimit.set(2);
    this.extrasReady.set(totalGroups <= 2);

    if (totalGroups <= 2 || typeof requestAnimationFrame !== 'function') {
      this.renderedGroupLimit.set(Number.MAX_SAFE_INTEGER);
      this.extrasReady.set(true);
      return;
    }

    const step = () => {
      const next = this.renderedGroupLimit() + 2;
      this.renderedGroupLimit.set(next);
      if (next >= totalGroups) {
        this.extrasReady.set(true);
        this.streamRafId = null;
        return;
      }
      this.streamRafId = requestAnimationFrame(step);
    };
    this.streamRafId = requestAnimationFrame(step);
  }

  private flushAllGroups(): void {
    this.cancelStream();
    this.renderedGroupLimit.set(Number.MAX_SAFE_INTEGER);
    this.extrasReady.set(true);
  }

  loadBundle(): void {
    this.loading.set(true);
    this.error.set(null);
    this.content
      .loadRevision()
      .then((data) => {
        this.indexBundle(data);
        this.bundle.set(data);
        this.loading.set(false);
        this.startProgressiveStream(this.groupedBoxes().length);
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Unable to load revision pack.';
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

  jumpToSection(id: string): void {
    if (typeof document === 'undefined') return;
    this.flushAllGroups();
    queueMicrotask(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  printPage(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }
}
