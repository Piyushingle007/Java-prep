import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { InterviewQuestion } from '../../../core/models/study.models';
import { StudyStoreService } from '../../../core/services/study-store.service';
import { SafeHtmlPipe } from '../../pipes/safe-html.pipe';
import { IconComponent } from '../icon/icon.component';

type QaLayer = 'spoken' | 'deep' | 'followup';

@Component({
  selector: 'app-qa-bank',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SafeHtmlPipe, IconComponent],
  template: `
    <section id="interview-qa-bank" class="qa-section" aria-label="Interview Q&A bank">
      <div class="qa-header">
        <div>
          <h2>Interview Q&amp;A bank</h2>
          <p class="qa-subtitle num">{{ questions().length }} spoken and deep-dive prompts</p>
        </div>
        <button type="button" class="btn btn--quiet" (click)="toggleAll()">
          {{ allOpen() ? 'Collapse all' : 'Expand all' }}
        </button>
      </div>

      <div class="qa-list">
        @for (q of questions(); track q.id) {
          @let isOpen = !!openMap()[q.id];
          @let activeTab = activeLayer(q.id);
          @let starred = store.starredSet().has(q.id);

          <article class="surface-card qa-card">
            <div class="qa-card__head">
              <button
                type="button"
                class="qa-card__trigger"
                [attr.aria-expanded]="isOpen"
                [attr.aria-controls]="'qa-ans-' + q.id"
                (click)="toggleOne(q.id)"
              >
                <app-icon [name]="isOpen ? 'chevron-down' : 'chevron-right'" [size]="17" />
                <span class="qa-card__question">{{ q.question }}</span>
              </button>

              <div class="qa-card__meta">
                <span class="chip" [class.chip--accent]="q.tier === 'senior-staff'">
                  {{ tierLabel(q.tier) }}
                </span>
                <button
                  type="button"
                  class="btn btn--quiet qa-card__star"
                  [attr.aria-pressed]="starred"
                  [attr.aria-label]="starred ? 'Remove from weak list' : 'Add to weak list'"
                  [attr.title]="starred ? 'Remove from weak list' : 'Add to weak list'"
                  (click)="store.toggleStarQuestion(q.id)"
                >
                  <app-icon [name]="starred ? 'star-filled' : 'star'" [size]="16" />
                </button>
              </div>
            </div>

            @if (isOpen) {
              <div [id]="'qa-ans-' + q.id" class="qa-card__body">
                @if (q.deepDiveHtml || q.followUpHtml) {
                  <div class="qa-tabs" role="tablist" aria-label="Answer layers">
                    <button
                      type="button"
                      role="tab"
                      class="qa-tab"
                      [attr.aria-selected]="activeTab === 'spoken'"
                      (click)="setLayer(q.id, 'spoken')"
                    >
                      60s spoken
                    </button>
                    @if (q.deepDiveHtml) {
                      <button
                        type="button"
                        role="tab"
                        class="qa-tab"
                        [attr.aria-selected]="activeTab === 'deep'"
                        (click)="setLayer(q.id, 'deep')"
                      >
                        Deep dive
                      </button>
                    }
                    @if (q.followUpHtml) {
                      <button
                        type="button"
                        role="tab"
                        class="qa-tab"
                        [attr.aria-selected]="activeTab === 'followup'"
                        (click)="setLayer(q.id, 'followup')"
                      >
                        Follow-up
                      </button>
                    }
                  </div>
                }

                <div class="qa-card__answer prose-body">
                  @switch (activeTab) {
                    @case ('deep') {
                      <div [innerHTML]="(q.deepDiveHtml ?? q.spokenHtml) | safeHtml"></div>
                    }
                    @case ('followup') {
                      <div [innerHTML]="(q.followUpHtml ?? q.spokenHtml) | safeHtml"></div>
                    }
                    @default {
                      <div [innerHTML]="q.spokenHtml | safeHtml"></div>
                    }
                  }
                </div>
              </div>
            }
          </article>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .qa-section {
        margin-top: var(--space-xl);
      }
      .qa-header {
        display: flex;
        align-items: flex-end;
        justify-content: space-between;
        gap: var(--space-md);
        flex-wrap: wrap;
        margin-bottom: var(--space-md);
      }
      .qa-subtitle {
        font-size: var(--text-sm);
        color: var(--color-muted);
        margin-top: var(--space-2xs);
      }
      .qa-list {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: var(--space-sm);
      }
      .qa-card {
        min-width: 0;
        max-width: 100%;
        padding: var(--space-md);
        content-visibility: auto;
        contain-intrinsic-size: auto 84px;
      }
      .qa-card__body,
      .qa-card__answer {
        min-width: 0;
        max-width: 100%;
      }
      .qa-card__head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--space-sm);
      }
      .qa-card__trigger {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: flex-start;
        gap: var(--space-xs);
        padding: var(--space-2xs) 0;
        border: 0;
        background: transparent;
        text-align: left;
        cursor: pointer;
        color: var(--color-ink);
        font-weight: 600;
        line-height: 1.4;
      }
      .qa-card__question {
        flex: 1;
        min-width: 0;
      }
      .qa-card__meta {
        display: flex;
        align-items: center;
        gap: var(--space-xs);
        flex-shrink: 0;
      }
      .qa-card__star {
        min-width: 36px;
        min-height: 36px;
        padding: 0;
      }
      .qa-card__star[aria-pressed="true"] {
        background: var(--color-accent-soft);
        border-color: var(--color-accent);
        color: var(--color-accent-soft-ink);
      }
      .qa-card__body {
        margin-top: var(--space-sm);
      }
      .qa-tabs {
        display: flex;
        gap: var(--space-xs);
        margin-bottom: var(--space-xs);
        flex-wrap: wrap;
      }
      .qa-tab {
        min-height: 34px;
        padding: 0 var(--space-sm);
        border: var(--rule-hair) solid var(--color-rule);
        border-radius: var(--radius-pill);
        background: var(--color-paper);
        color: var(--color-ink-2);
        font-size: var(--text-xs);
        font-weight: 600;
        cursor: pointer;
      }
      .qa-tab[aria-selected="true"] {
        background: var(--color-accent);
        color: var(--color-accent-ink);
        border-color: var(--color-accent);
      }
      .qa-card__answer {
        padding-top: var(--space-sm);
        border-top: var(--rule-hair) solid var(--color-rule);
      }
    `,
  ],
})
export class QaBankComponent {
  protected readonly store = inject(StudyStoreService);
  readonly questions = input.required<InterviewQuestion[]>();

  readonly openMap = signal<Record<string, boolean>>({});
  readonly layerMap = signal<Record<string, QaLayer>>({});

  readonly allOpen = computed(() => {
    const list = this.questions();
    const map = this.openMap();
    return list.length > 0 && list.every((q) => !!map[q.id]);
  });

  tierLabel(tier: InterviewQuestion['tier']): string {
    if (tier === 'warm-up') return 'Warm-up';
    if (tier === 'intermediate') return 'Intermediate';
    return 'Senior / Staff';
  }

  activeLayer(id: string): QaLayer {
    return this.layerMap()[id] ?? 'spoken';
  }

  setLayer(id: string, layer: QaLayer): void {
    this.layerMap.update((prev) => ({ ...prev, [id]: layer }));
  }

  toggleOne(id: string): void {
    this.openMap.update((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  toggleAll(): void {
    const next = !this.allOpen();
    const map: Record<string, boolean> = {};
    for (const q of this.questions()) map[q.id] = next;
    this.openMap.set(map);
  }
}
