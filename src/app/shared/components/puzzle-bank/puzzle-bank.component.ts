import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { PuzzleItem } from '../../../core/models/study.models';
import { SafeHtmlPipe } from '../../pipes/safe-html.pipe';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-puzzle-bank',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SafeHtmlPipe, IconComponent],
  template: `
    <section id="puzzles-bank" class="puzzle-section" aria-label="Spot the bug and output puzzles">
      <div class="puzzle-header">
        <div>
          <h2>Spot the bug and predict the output</h2>
          <p class="puzzle-subtitle">Trace the code before opening the solution.</p>
        </div>
        <button type="button" class="btn btn--quiet" (click)="toggleAll()">
          {{ allOpen() ? 'Collapse all' : 'Reveal all' }}
        </button>
      </div>

      <div class="puzzle-list">
        @for (item of puzzles(); track item.id) {
          @let isOpen = !!openMap()[item.id];
          <article class="surface-card puzzle-card">
            <h3 class="puzzle-card__title">{{ item.title }}</h3>
            <div class="prose-body puzzle-card__prompt" [innerHTML]="item.promptHtml | safeHtml"></div>
            <div class="puzzle-card__actions">
              <button
                type="button"
                class="btn"
                [attr.aria-expanded]="isOpen"
                [attr.aria-controls]="'sol-' + item.id"
                (click)="toggleOne(item.id)"
              >
                <app-icon [name]="isOpen ? 'chevron-down' : 'chevron-right'" [size]="16" />
                <span>{{ isOpen ? 'Hide solution' : 'Reveal solution' }}</span>
              </button>
            </div>

            @if (isOpen) {
              <div [id]="'sol-' + item.id" class="puzzle-card__solution prose-body">
                <div [innerHTML]="item.solutionHtml | safeHtml"></div>
              </div>
            }
          </article>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .puzzle-section {
        margin-top: var(--space-xl);
      }
      .puzzle-header {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: var(--space-md);
        flex-wrap: wrap;
        margin-bottom: var(--space-md);
      }
      .puzzle-subtitle {
        font-size: var(--text-sm);
        color: var(--color-muted);
        margin-top: var(--space-2xs);
      }
      .puzzle-list {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-md);
      }
      .puzzle-card {
        min-width: 0;
        max-width: 100%;
        padding: var(--space-lg);
        content-visibility: auto;
        contain-intrinsic-size: auto 240px;
      }
      .puzzle-card__prompt,
      .puzzle-card__solution {
        min-width: 0;
        max-width: 100%;
      }
      .puzzle-card__title {
        margin-bottom: var(--space-sm);
      }
      .puzzle-card__actions {
        margin-top: var(--space-md);
      }
      .puzzle-card__solution {
        margin-top: var(--space-md);
        padding-top: var(--space-md);
        border-top: var(--rule-hair) solid var(--color-rule);
      }
    `,
  ],
})
export class PuzzleBankComponent {
  readonly puzzles = input.required<PuzzleItem[]>();
  readonly openMap = signal<Record<string, boolean>>({});

  allOpen(): boolean {
    const list = this.puzzles();
    const map = this.openMap();
    return list.length > 0 && list.every((p) => !!map[p.id]);
  }

  toggleOne(id: string): void {
    this.openMap.update((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  toggleAll(): void {
    const nextState = !this.allOpen();
    const next: Record<string, boolean> = {};
    for (const p of this.puzzles()) {
      next[p.id] = nextState;
    }
    this.openMap.set(next);
  }
}
