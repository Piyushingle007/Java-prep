import { Injectable, signal } from '@angular/core';

export interface BreadcrumbItem {
  label: string;
  route: string | null;
}

@Injectable({ providedIn: 'root' })
export class ShellUiService {
  readonly breadcrumbs = signal<BreadcrumbItem[]>([{ label: 'Dashboard', route: '/' }]);
  readonly activeModuleSlug = signal<string | null>(null);
  readonly activeNoteSlug = signal<string | null>(null);
  readonly drawerOpen = signal<boolean>(false);
  readonly searchOpen = signal<boolean>(false);

  setNavigationContext(
    breadcrumbs: BreadcrumbItem[],
    moduleSlug: string | null = null,
    noteSlug: string | null = null
  ): void {
    this.breadcrumbs.set(breadcrumbs);
    this.activeModuleSlug.set(moduleSlug);
    this.activeNoteSlug.set(noteSlug);
  }

  openDrawer(): void {
    this.drawerOpen.set(true);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
  }

  toggleDrawer(): void {
    this.drawerOpen.update((v) => !v);
  }

  openSearch(): void {
    this.searchOpen.set(true);
  }

  closeSearch(): void {
    this.searchOpen.set(false);
  }

  toggleSearch(): void {
    this.searchOpen.update((v) => !v);
  }
}
