import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { AccentPaletteId, FontSizeScale, ThemeMode } from '../../core/models/study.models';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { StudyStoreService } from '../../core/services/study-store.service';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss',
})
export class SettingsPage {
  protected readonly store = inject(StudyStoreService);
  private readonly shell = inject(ShellUiService);
  private readonly titleService = inject(Title);

  private readonly resetDialog = viewChild<ElementRef<HTMLDialogElement>>('resetDialog');

  readonly resetModalOpen = signal<boolean>(false);
  readonly importStatus = signal<{ kind: 'success' | 'error'; message: string } | null>(null);
  readonly statusMessage = signal<string>('');

  readonly themeModes: readonly { id: ThemeMode; label: string }[] = [
    { id: 'system', label: 'System' },
    { id: 'light', label: 'Light' },
    { id: 'dark', label: 'Dark' },
  ];

  readonly accentPalettes: readonly { id: AccentPaletteId; label: string }[] = [
    { id: 'teal', label: 'Studio Teal' },
    { id: 'indigo', label: 'Staff Indigo' },
    { id: 'cobalt', label: 'JDK Cobalt' },
    { id: 'emerald', label: 'Runtime Emerald' },
    { id: 'amber', label: 'JVM Amber' },
    { id: 'plum', label: 'Compiler Plum' },
  ];

  readonly fontSizes: readonly { id: FontSizeScale; label: string }[] = [
    { id: 'compact', label: 'Compact (15px)' },
    { id: 'comfortable', label: 'Comfortable (16px)' },
    { id: 'large', label: 'Large (18px)' },
  ];

  constructor() {
    this.shell.setNavigationContext([{ label: 'Settings', route: null }]);
    this.titleService.setTitle('Settings — Core Java Interview Studio');

    effect((onCleanup) => {
      const dialog = this.resetDialog()?.nativeElement;
      const open = this.resetModalOpen();
      if (!dialog) return;

      if (open && !dialog.open) {
        dialog.showModal();
      } else if (!open && dialog.open) {
        dialog.close();
      }

      const handleCancel = (ev: Event) => {
        ev.preventDefault();
        this.resetModalOpen.set(false);
      };
      const handleBackdrop = (ev: MouseEvent) => {
        if (ev.target === dialog) {
          this.resetModalOpen.set(false);
        }
      };

      dialog.addEventListener('cancel', handleCancel);
      dialog.addEventListener('click', handleBackdrop);
      onCleanup(() => {
        dialog.removeEventListener('cancel', handleCancel);
        dialog.removeEventListener('click', handleBackdrop);
      });
    });
  }

  setThemeMode(theme: ThemeMode): void {
    this.store.updateSettings({ theme });
  }

  setAccent(accent: AccentPaletteId): void {
    this.store.updateSettings({ accent });
  }

  setFontSize(fontSize: FontSizeScale): void {
    this.store.updateSettings({ fontSize });
  }

  exportBackup(): void {
    if (typeof document === 'undefined') return;
    const json = this.store.exportStateJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const today = new Date().toISOString().slice(0, 10);
    link.download = `java-interview-studio-${today}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    this.statusMessage.set('Progress backup downloaded.');
  }

  async onImportFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = this.store.importStateJson(text);
      if (res.ok) {
        this.importStatus.set({
          kind: 'success',
          message: 'Progress backup imported and validated.',
        });
      } else {
        this.importStatus.set({
          kind: 'error',
          message: res.error ?? 'Failed to validate backup file.',
        });
      }
    } catch {
      this.importStatus.set({
        kind: 'error',
        message: 'Could not read selected file.',
      });
    } finally {
      input.value = '';
    }
  }

  confirmReset(): void {
    this.store.resetAllProgress();
    this.resetModalOpen.set(false);
    this.statusMessage.set('All study progress has been reset.');
  }
}
