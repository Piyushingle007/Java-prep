import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { ContentDataService } from './core/services/content-data.service';
import { StudyStoreService } from './core/services/study-store.service';
import { ShellUiService } from './core/services/shell-ui.service';
import { AppIconName, IconComponent } from './shared/components/icon/icon.component';
import { ModuleSummary } from './core/models/study.models';
import { SearchPaletteComponent } from './shared/components/search-palette/search-palette.component';

interface NavDestination {
  label: string;
  route: string;
  icon: AppIconName;
  exact?: boolean;
}

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, SearchPaletteComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly content = inject(ContentDataService);
  protected readonly store = inject(StudyStoreService);
  protected readonly shell = inject(ShellUiService);
  private readonly router = inject(Router);

  private readonly drawerToggleBtn = viewChild<ElementRef<HTMLButtonElement>>('drawerToggleBtn');
  private readonly drawerCloseBtn = viewChild<ElementRef<HTMLButtonElement>>('drawerCloseBtn');
  private readonly sidebarDrawerEl = viewChild<ElementRef<HTMLElement>>('sidebarDrawerEl');

  readonly expandedModules = signal<Record<string, boolean>>({
    '01-jvm-internals': true,
  });

  readonly primaryDestinations: readonly NavDestination[] = [
    { label: 'Dashboard', route: '/', icon: 'home', exact: true },
    { label: 'Interview cards', route: '/interview', icon: 'cards' },
    { label: 'Timed quiz', route: '/quiz', icon: 'quiz' },
    { label: 'Revision sheet', route: '/revision', icon: 'revision' },
    { label: 'Study plan', route: '/study-plan', icon: 'plan' },
    { label: 'Java examples', route: '/examples', icon: 'code' },
    { label: 'Bookmarks', route: '/bookmarks', icon: 'bookmark' },
    { label: 'Settings', route: '/settings', icon: 'settings' },
  ];

  readonly manifest = this.content.manifest;
  readonly modules = computed(() => this.manifest()?.modules ?? []);
  readonly notesBySlug = computed(() => {
    const map = new Map<string, { slug: string; numberLabel: string; title: string }>();
    for (const n of this.manifest()?.notes ?? []) {
      map.set(n.slug, { slug: n.slug, numberLabel: n.numberLabel, title: n.title });
    }
    return map;
  });

  readonly themeIcon = computed<AppIconName>(() => {
    if (this.store.activeCustomTheme()) {
      return this.store.effectiveIsDark() ? 'moon' : 'sun';
    }
    const t = this.store.settings().theme;
    if (t === 'light') return 'sun';
    if (t === 'dark') return 'moon';
    return 'monitor';
  });

  readonly themeLabel = computed(() => {
    const custom = this.store.activeCustomTheme();
    if (custom) {
      return `Theme: ${custom.name} (click for preset mode)`;
    }
    const t = this.store.settings().theme;
    if (t === 'light') return 'Theme: Light';
    if (t === 'dark') return 'Theme: Dark';
    return 'Theme: System';
  });

  constructor() {
    effect(() => {
      const activeMod = this.shell.activeModuleSlug();
      if (activeMod) {
        this.expandedModules.update((prev) => ({ ...prev, [activeMod]: true }));
      }
    });

    effect(() => {
      const open = this.shell.drawerOpen();
      if (open) {
        queueMicrotask(() => {
          this.drawerCloseBtn()?.nativeElement.focus();
        });
      }
    });
  }

  @HostListener('document:keydown', ['$event'])
  onGlobalKeydown(event: KeyboardEvent): void {
    const isMetaK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
    if (isMetaK) {
      event.preventDefault();
      this.shell.toggleSearch();
      return;
    }
    if (event.key === 'Escape' && this.shell.drawerOpen()) {
      event.preventDefault();
      this.closeDrawerAndRestoreFocus();
      return;
    }
    if (event.key === 'Tab' && this.shell.drawerOpen()) {
      this.onDrawerKeydown(event);
    }
  }

  onDrawerKeydown(event: KeyboardEvent): void {
    if (!this.shell.drawerOpen() || event.key !== 'Tab') return;
    const container = this.sidebarDrawerEl()?.nativeElement;
    if (!container) return;
    const focusables = [...container.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')];
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  closeDrawerAndRestoreFocus(): void {
    this.shell.closeDrawer();
    queueMicrotask(() => {
      this.drawerToggleBtn()?.nativeElement.focus();
    });
  }

  toggleModule(slug: string): void {
    this.expandedModules.update((prev) => ({
      ...prev,
      [slug]: !prev[slug],
    }));
  }

  isModuleExpanded(slug: string): boolean {
    return !!this.expandedModules()[slug];
  }

  moduleProgress(mod: ModuleSummary): { done: number; total: number; dashOffset: number } {
    const completed = this.store.completedNotes();
    const done = mod.guideSlugs.filter((s) => completed[s] !== undefined).length;
    const total = mod.guideSlugs.length || 1;
    const circumference = 43.98;
    const ratio = done / total;
    return {
      done,
      total: mod.guideSlugs.length,
      dashOffset: circumference * (1 - ratio),
    };
  }

  onNavigated(): void {
    if (this.shell.drawerOpen()) {
      this.shell.closeDrawer();
    }
  }

  openModulesList(): void {
    const mods = this.modules();
    if (mods.length) {
      void this.router.navigate(['/modules', mods[0].slug]);
    }
  }
}
