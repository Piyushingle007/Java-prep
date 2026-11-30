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
export class RevisionPage implements OnInit {
  protected readonly content = inject(ContentDataService);
  private readonly shell = inject(ShellUiService);
  private readonly titleService = inject(Title);

  readonly bundle = signal<RevisionBundle | null>(null);
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);

  readonly query = signal<string>('');
  readonly moduleFilter = signal<string>('all');
  readonly compactMode = signal<boolean>(false);

  readonly groupedBoxes = computed<RevisionModuleGroup[]>(() => {
    const b = this.bundle();
    if (!b) return [];
    const q = this.query().trim().toLowerCase();
    const modFilter = this.moduleFilter();

    const byModule = new Map<string, RevisionModuleGroup>();
    for (const box of b.boxes) {
      if (modFilter !== 'all' && box.moduleSlug !== modFilter) continue;

      if (q) {
        const hay = [
          box.noteTitle,
          box.moduleTitle,
          ...box.summaryBullets,
          ...box.checklistItems.map((i) => i.rawText),
        ]
          .join(' ')
          .toLowerCase();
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

  readonly filteredCheatSheets = computed<CheatSheetSection[]>(() => {
    const b = this.bundle();
    if (!b) return [];
    if (this.moduleFilter() !== 'all') return [];
    const q = this.query().trim().toLowerCase();
    if (!q) return b.cheatSheets;
    return b.cheatSheets.filter(
      (cs) => cs.title.toLowerCase().includes(q) || cs.html.toLowerCase().includes(q)
    );
  });

  readonly filteredGotchas = computed(() => {
    const b = this.bundle();
    if (!b || this.moduleFilter() !== 'all') return [];
    const q = this.query().trim().toLowerCase();
    if (!q) return b.topGotchasItems;
    return b.topGotchasItems.filter(
      (item) => item.title.toLowerCase().includes(q) || item.html.toLowerCase().includes(q)
    );
  });

  constructor() {
    this.shell.setNavigationContext([{ label: 'Revision sheet', route: null }]);
    this.titleService.setTitle('Revision Cheat Sheet — Core Java Interview Studio');
  }

  ngOnInit(): void {
    this.loadBundle();
  }

  loadBundle(): void {
    this.loading.set(true);
    this.error.set(null);
    this.content
      .loadRevision()
      .then((data) => {
        this.bundle.set(data);
        this.loading.set(false);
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
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  printPage(): void {
    if (typeof window !== 'undefined') {
      window.print();
    }
  }
}
