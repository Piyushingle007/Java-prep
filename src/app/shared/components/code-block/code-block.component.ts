import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { StudyStoreService } from '../../../core/services/study-store.service';
import { SafeHtmlPipe } from '../../pipes/safe-html.pipe';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-code-block',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SafeHtmlPipe, IconComponent],
  template: `
    <figure
      class="code-card"
      [class.code-block--numbered]="effectiveLineNumbers() && !isAscii()"
      [class.code-card--ascii]="isAscii()"
    >
      <figcaption class="code-card__bar">
        <span class="code-card__lang">{{ displayLang() }}</span>
        <div class="code-card__actions">
          @if (!isAscii()) {
            <button
              type="button"
              class="btn btn--quiet code-card__btn"
              [attr.aria-pressed]="effectiveLineNumbers()"
              (click)="toggleLineNumbers()"
            >
              <app-icon name="list" [size]="14" />
              <span>{{ effectiveLineNumbers() ? 'Hide lines' : 'Show lines' }}</span>
            </button>
          }
          <button
            type="button"
            class="btn btn--quiet code-card__btn"
            [attr.data-state]="copied() ? 'success' : null"
            (click)="copyCode()"
          >
            <app-icon [name]="copied() ? 'check' : 'copy'" [size]="14" />
            <span>{{ copied() ? 'Copied' : 'Copy' }}</span>
          </button>
        </div>
      </figcaption>
      <div class="code-card__scroll" tabindex="0" [attr.aria-label]="displayLang() + ' code sample'">
        <div class="code-card__inner" [innerHTML]="html() | safeHtml"></div>
      </div>
    </figure>
  `,
  styles: [
    `
      .code-card {
        margin: var(--space-md) 0;
        border: var(--rule-hair) solid var(--color-rule);
        border-radius: var(--radius-card);
        background: var(--color-code-bg);
        color: var(--color-ink);
        overflow: hidden;
      }
      .code-card__bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-sm);
        padding: var(--space-xs) var(--space-md);
        background: var(--color-code-bar);
        border-bottom: var(--rule-hair) solid var(--color-rule);
      }
      .code-card__lang {
        font-family: var(--font-body);
        font-size: var(--text-xs);
        font-weight: 600;
        color: var(--color-muted);
      }
      .code-card__actions {
        display: flex;
        align-items: center;
        gap: var(--space-2xs);
      }
      .code-card__btn {
        min-height: 32px;
        padding: 0 var(--space-xs);
        font-size: var(--text-xs);
      }
      .code-card__scroll {
        overflow-x: auto;
        position: relative;
        mask-image: linear-gradient(to right, var(--color-ink) 0%, var(--color-ink) 96%, transparent 100%);
      }
      .code-card--ascii .shiki {
        font-size: 0.8125rem;
        line-height: 1.45;
      }
    `,
  ],
})
export class CodeBlockComponent {
  private readonly store = inject(StudyStoreService);

  readonly code = input.required<string>();
  readonly html = input.required<string>();
  readonly lang = input<string>('java');
  readonly filename = input<string | null>(null);

  private readonly localLineNumbers = signal<boolean | null>(null);
  readonly copied = signal<boolean>(false);

  readonly effectiveLineNumbers = computed(
    () => this.localLineNumbers() ?? this.store.settings().showLineNumbers
  );

  readonly isAscii = computed(() => {
    const l = this.lang().toLowerCase();
    if (l !== 'text' && l !== 'plaintext' && l !== '') return false;
    return /[┌┐└┘├┤┬┴┼─│►▼▲+]{2,}|\+[-=]{4,}\+/.test(this.code());
  });

  readonly displayLang = computed(() => {
    if (this.filename()) return this.filename()!;
    if (this.isAscii()) return 'Architecture diagram';
    const l = this.lang().toLowerCase();
    const map: Record<string, string> = {
      java: 'Java',
      bash: 'Shell',
      shell: 'Shell',
      json: 'JSON',
      xml: 'XML',
      yaml: 'YAML',
      sql: 'SQL',
      properties: 'Properties',
      text: 'Output',
    };
    return map[l] ?? l;
  });

  toggleLineNumbers(): void {
    this.localLineNumbers.set(!this.effectiveLineNumbers());
  }

  async copyCode(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.code());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1800);
    } catch {
      this.copied.set(false);
    }
  }
}
