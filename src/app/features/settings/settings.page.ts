import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import {
  AccentPaletteId,
  CustomHexTheme,
  FontSizeScale,
  ThemeMode,
} from '../../core/models/study.models';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { StudyStoreService } from '../../core/services/study-store.service';
import {
  CURATED_60_30_10_PRESETS,
  CuratedHexPreset,
  deriveThemeTokens,
  normalizeHex,
} from '../../core/utils/theme-color';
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
    { id: 'teal', label: 'Furrow Manila' },
    { id: 'indigo', label: 'Staff Indigo' },
    { id: 'cobalt', label: 'JDK Cobalt' },
    { id: 'emerald', label: 'Runtime Emerald' },
    { id: 'amber', label: 'JVM Amber' },
    { id: 'plum', label: 'Compiler Plum' },
  ];

  readonly curatedPresets = CURATED_60_30_10_PRESETS;

  // Custom 60-30-10 hex theme builder state
  readonly editingThemeId = signal<string | null>(null);
  readonly themeNameInput = signal<string>('My Furrow Theme');
  readonly primaryHexInput = signal<string>('#f4f0e7');
  readonly secondaryHexInput = signal<string>('#fefdf9');
  readonly accentHexInput = signal<string>('#ec7728');
  readonly themeFormError = signal<string | null>(null);

  readonly normalizedPrimary = computed(() => normalizeHex(this.primaryHexInput()));
  readonly normalizedSecondary = computed(() => normalizeHex(this.secondaryHexInput()));
  readonly normalizedAccent = computed(() => normalizeHex(this.accentHexInput()));

  readonly previewDerived = computed(() =>
    deriveThemeTokens({
      primaryHex: this.normalizedPrimary() ?? '#f4f0e7',
      secondaryHex: this.normalizedSecondary() ?? '#fefdf9',
      accentHex: this.normalizedAccent() ?? '#ec7728',
    })
  );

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
    this.store.updateSettings({ theme, activeCustomThemeId: null });
    this.statusMessage.set(`Color mode set to ${theme}.`);
  }

  setAccent(accent: AccentPaletteId): void {
    this.store.updateSettings({ accent, activeCustomThemeId: null });
    this.statusMessage.set(`Accent palette switched to ${accent}.`);
  }

  loadPresetIntoBuilder(preset: CuratedHexPreset): void {
    this.editingThemeId.set(null);
    this.themeNameInput.set(preset.name);
    this.primaryHexInput.set(preset.primaryHex);
    this.secondaryHexInput.set(preset.secondaryHex);
    this.accentHexInput.set(preset.accentHex);
    this.themeFormError.set(null);
    this.statusMessage.set(`Loaded ${preset.name} 60-30-10 values into the builder.`);
  }

  onHexTextChange(role: 'primary' | 'secondary' | 'accent', raw: string): void {
    this.themeFormError.set(null);
    if (role === 'primary') this.primaryHexInput.set(raw);
    else if (role === 'secondary') this.secondaryHexInput.set(raw);
    else this.accentHexInput.set(raw);
  }

  onHexPickerChange(role: 'primary' | 'secondary' | 'accent', hex: string): void {
    const clean = normalizeHex(hex);
    if (!clean) return;
    this.onHexTextChange(role, clean);
  }

  saveAndApplyCustomTheme(): void {
    const cleanName = this.themeNameInput().trim();
    if (!cleanName) {
      this.themeFormError.set('Enter a name for this 60-30-10 theme before saving.');
      return;
    }
    const p = normalizeHex(this.primaryHexInput());
    const s = normalizeHex(this.secondaryHexInput());
    const a = normalizeHex(this.accentHexInput());
    if (!p || !s || !a) {
      this.themeFormError.set(
        'Enter valid 3- or 6-digit hex codes for 60% Base, 30% Surface, and 10% Accent.'
      );
      return;
    }

    const saved = this.store.saveCustomTheme(
      {
        id: this.editingThemeId() ?? undefined,
        name: cleanName,
        primaryHex: p,
        secondaryHex: s,
        accentHex: a,
      },
      true
    );
    this.primaryHexInput.set(saved.primaryHex);
    this.secondaryHexInput.set(saved.secondaryHex);
    this.accentHexInput.set(saved.accentHex);
    this.editingThemeId.set(null);
    this.themeFormError.set(null);
    this.statusMessage.set(`Saved and applied custom theme ${saved.name}.`);
  }

  applySavedCustomTheme(theme: CustomHexTheme): void {
    this.store.applyCustomTheme(theme.id);
    this.statusMessage.set(`Applied custom theme ${theme.name}.`);
  }

  editSavedCustomTheme(theme: CustomHexTheme): void {
    this.editingThemeId.set(theme.id);
    this.themeNameInput.set(theme.name);
    this.primaryHexInput.set(theme.primaryHex);
    this.secondaryHexInput.set(theme.secondaryHex);
    this.accentHexInput.set(theme.accentHex);
    this.themeFormError.set(null);
    this.statusMessage.set(`Editing saved theme ${theme.name}.`);
  }

  deleteSavedCustomTheme(theme: CustomHexTheme): void {
    if (this.editingThemeId() === theme.id) {
      this.cancelCustomThemeEdit();
    }
    this.store.deleteCustomTheme(theme.id);
    this.statusMessage.set(`Deleted custom theme ${theme.name}.`);
  }

  cancelCustomThemeEdit(): void {
    this.editingThemeId.set(null);
    this.themeFormError.set(null);
  }

  resetBuilderFields(): void {
    this.loadPresetIntoBuilder(this.curatedPresets[0]);
    this.themeNameInput.set('My Furrow Theme');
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
