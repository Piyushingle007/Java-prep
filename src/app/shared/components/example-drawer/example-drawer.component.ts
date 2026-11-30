import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { JavaExample } from '../../../core/models/study.models';
import { StudyStoreService } from '../../../core/services/study-store.service';
import { CodeBlockComponent } from '../code-block/code-block.component';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-example-drawer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CodeBlockComponent, IconComponent],
  template: `
    <section class="examples-panel" aria-label="Linked runnable Java examples">
      <h2 class="examples-panel__heading">Runnable Java examples</h2>
      <div class="examples-panel__list">
        @for (ex of examples(); track ex.id) {
          @let isOpen = !!expandedMap()[ex.id];
          @let isPinned = store.pinnedExampleSet().has(ex.id);
          <article class="surface-card example-item">
            <div class="example-item__head">
              <div>
                <h3 class="example-item__title">{{ ex.className }}.java</h3>
                <p class="example-item__summary">{{ ex.expectedOutputSummary }}</p>
              </div>
              <div class="example-item__actions">
                <button
                  type="button"
                  class="btn btn--quiet"
                  [attr.aria-pressed]="isPinned"
                  (click)="store.togglePinExample(ex.id)"
                >
                  <app-icon [name]="isPinned ? 'bookmark-filled' : 'bookmark'" [size]="15" />
                  <span>{{ isPinned ? 'Pinned' : 'Pin' }}</span>
                </button>
                <a class="btn btn--quiet" [routerLink]="['/examples', ex.slug]">
                  <span>Open full view</span>
                </a>
                <button
                  type="button"
                  class="btn"
                  [attr.aria-expanded]="isOpen"
                  (click)="toggleExample(ex.id)"
                >
                  <app-icon [name]="isOpen ? 'chevron-down' : 'code'" [size]="15" />
                  <span>{{ isOpen ? 'Hide source' : 'Inspect source' }}</span>
                </button>
              </div>
            </div>

            @if (isOpen) {
              <div class="example-item__body">
                <div class="surface-well example-item__cmds">
                  <div class="example-item__cmd-row">
                    <span class="example-item__cmd-label">Compile and run from java-interview-mastery</span>
                    <button
                      type="button"
                      class="btn btn--quiet"
                      [attr.data-state]="copiedId() === ex.id ? 'success' : null"
                      (click)="copyCommands(ex)"
                    >
                      <app-icon [name]="copiedId() === ex.id ? 'check' : 'copy'" [size]="14" />
                      <span>{{ copiedId() === ex.id ? 'Copied' : 'Copy commands' }}</span>
                    </button>
                  </div>
                  <pre class="example-item__pre"><code>{{ ex.compileCmd }}&#10;{{ ex.runCmd }}</code></pre>
                </div>

                <app-code-block
                  [code]="ex.code"
                  [html]="ex.highlightedHtml"
                  lang="java"
                  [filename]="ex.relativePath"
                />
              </div>
            }
          </article>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .examples-panel {
        margin-top: var(--space-xl);
      }
      .examples-panel__heading {
        margin-bottom: var(--space-md);
      }
      .examples-panel__list {
        display: grid;
        gap: var(--space-sm);
      }
      .example-item {
        padding: var(--space-md);
      }
      .example-item__head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--space-md);
        flex-wrap: wrap;
      }
      .example-item__title {
        font-family: var(--font-outlier);
        font-size: var(--text-md);
      }
      .example-item__summary {
        margin-top: var(--space-2xs);
        font-size: var(--text-sm);
        color: var(--color-muted);
        max-width: 60ch;
      }
      .example-item__actions {
        display: flex;
        align-items: center;
        gap: var(--space-xs);
        flex-wrap: wrap;
      }
      .example-item__body {
        margin-top: var(--space-md);
      }
      .example-item__cmds {
        padding: var(--space-sm) var(--space-md);
      }
      .example-item__cmd-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-sm);
        margin-bottom: var(--space-xs);
      }
      .example-item__cmd-label {
        font-size: var(--text-xs);
        font-weight: 600;
        color: var(--color-muted);
      }
      .example-item__pre {
        margin: 0;
        font-family: var(--font-outlier);
        font-size: var(--text-xs);
        overflow-x: auto;
        color: var(--color-ink);
      }
    `,
  ],
})
export class ExampleDrawerComponent {
  protected readonly store = inject(StudyStoreService);
  readonly examples = input.required<JavaExample[]>();
  readonly expandedMap = signal<Record<string, boolean>>({});
  readonly copiedId = signal<string | null>(null);

  toggleExample(id: string): void {
    this.expandedMap.update((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async copyCommands(ex: JavaExample): Promise<void> {
    try {
      await navigator.clipboard.writeText(`${ex.compileCmd}\n${ex.runCmd}`);
      this.copiedId.set(ex.id);
      setTimeout(() => this.copiedId.set(null), 1800);
    } catch {
      this.copiedId.set(null);
    }
  }
}
