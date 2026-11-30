import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { StudyStoreService } from '../../../core/services/study-store.service';
import { SafeHtmlPipe } from '../../pipes/safe-html.pipe';
import { IconComponent } from '../icon/icon.component';

@Component({
  selector: 'app-mermaid-diagram',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SafeHtmlPipe, IconComponent],
  template: `
    <figure class="mermaid-card">
      <figcaption class="mermaid-card__bar">
        <span class="mermaid-card__label">{{ title() || 'Architecture diagram' }}</span>
        @if (!renderError() && svgHtml()) {
          <button
            type="button"
            class="btn btn--quiet mermaid-card__btn"
            aria-label="Open diagram in fullscreen pan and zoom viewer"
            (click)="openModal()"
          >
            <app-icon name="expand" [size]="14" />
            <span>Expand</span>
          </button>
        }
      </figcaption>

      @if (renderError()) {
        <div class="mermaid-card__fallback">
          <p class="mermaid-card__error">Diagram preview fell back to source text.</p>
          <pre class="mermaid-card__source"><code>{{ code() }}</code></pre>
        </div>
      } @else if (!svgHtml()) {
        <div class="mermaid-card__loading" aria-busy="true">
          <div class="skeleton-block"></div>
        </div>
      } @else {
        <div
          class="mermaid-card__viewport"
          tabindex="0"
          role="button"
          aria-label="Click to inspect diagram fullscreen"
          (click)="openModal()"
          (keydown.enter)="openModal()"
          (keydown.space)="$event.preventDefault(); openModal()"
          [innerHTML]="svgHtml() | safeHtml"
        ></div>
      }
    </figure>

    <dialog
      #modalDialog
      class="mermaid-modal"
      aria-label="Fullscreen diagram viewer"
      (close)="onDialogClose()"
    >
      <div class="mermaid-modal__frame">
        <div class="mermaid-modal__bar">
          <span class="mermaid-modal__title">{{ title() || 'Diagram viewer' }}</span>
          <div class="mermaid-modal__controls">
            <button type="button" class="btn btn--quiet" aria-label="Zoom out" (click)="zoomBy(-0.25)">
              <app-icon name="zoom-out" [size]="16" />
            </button>
            <span class="num mermaid-modal__zoom">{{ zoomPct() }}%</span>
            <button type="button" class="btn btn--quiet" aria-label="Zoom in" (click)="zoomBy(0.25)">
              <app-icon name="zoom-in" [size]="16" />
            </button>
            <button type="button" class="btn btn--quiet" (click)="resetPanZoom()">
              <app-icon name="reset" [size]="15" />
              <span>Reset</span>
            </button>
            <button type="button" class="btn" aria-label="Close diagram modal" (click)="closeModal()">
              <app-icon name="close" [size]="16" />
              <span>Close</span>
            </button>
          </div>
        </div>

        <div
          class="mermaid-modal__canvas"
          (pointerdown)="onPointerDown($event)"
          (pointermove)="onPointerMove($event)"
          (pointerup)="onPointerUp()"
          (pointercancel)="onPointerUp()"
          (wheel)="onWheel($event)"
        >
          <div
            class="mermaid-modal__stage"
            [style.transform]="stageTransform()"
            [innerHTML]="svgHtml() | safeHtml"
          ></div>
        </div>
      </div>
    </dialog>
  `,
  styles: [
    `
      .mermaid-card {
        margin: var(--space-md) 0;
        border: var(--rule-hair) solid var(--color-rule);
        border-radius: var(--radius-card);
        background: var(--color-paper-2);
        color: var(--color-ink);
        overflow: hidden;
      }
      .mermaid-card__bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-sm);
        padding: var(--space-xs) var(--space-md);
        background: var(--color-paper-3);
        border-bottom: var(--rule-hair) solid var(--color-rule);
      }
      .mermaid-card__label {
        font-size: var(--text-xs);
        font-weight: 600;
        color: var(--color-muted);
      }
      .mermaid-card__btn {
        min-height: 32px;
        padding: 0 var(--space-xs);
        font-size: var(--text-xs);
      }
      .mermaid-card__loading {
        padding: var(--space-md);
      }
      .mermaid-card__viewport {
        padding: var(--space-md);
        overflow-x: auto;
        cursor: zoom-in;
        display: flex;
        justify-content: center;
      }
      .mermaid-card__viewport:focus-visible {
        outline: 2px solid var(--color-focus);
        outline-offset: -2px;
      }
      .mermaid-card__fallback {
        padding: var(--space-md);
      }
      .mermaid-card__error {
        font-size: var(--text-xs);
        color: var(--color-muted);
        margin-bottom: var(--space-xs);
      }
      .mermaid-card__source {
        margin: 0;
        padding: var(--space-sm);
        background: var(--color-code-bg);
        border-radius: var(--radius-sm);
        font-family: var(--font-outlier);
        font-size: var(--text-xs);
        overflow-x: auto;
      }
      .mermaid-modal {
        padding: 0;
        border: var(--rule-hair) solid var(--color-rule);
        border-radius: var(--radius-container);
        background: var(--color-paper-2);
        color: var(--color-ink);
        width: min(94vw, 1180px);
        height: min(88dvh, 840px);
        max-width: none;
        max-height: none;
        margin: auto;
        box-shadow: var(--shadow-modal);
      }
      .mermaid-modal::backdrop {
        background: var(--color-backdrop);
      }
      .mermaid-modal__frame {
        display: flex;
        flex-direction: column;
        height: 100%;
      }
      .mermaid-modal__bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-sm);
        padding: var(--space-sm) var(--space-md);
        border-bottom: var(--rule-hair) solid var(--color-rule);
        flex-wrap: wrap;
      }
      .mermaid-modal__title {
        font-weight: 600;
        font-size: var(--text-sm);
      }
      .mermaid-modal__controls {
        display: flex;
        align-items: center;
        gap: var(--space-xs);
      }
      .mermaid-modal__zoom {
        font-size: var(--text-xs);
        color: var(--color-muted);
        min-width: 3rem;
        text-align: center;
      }
      .mermaid-modal__canvas {
        flex: 1;
        overflow: hidden;
        display: grid;
        place-items: center;
        cursor: grab;
        touch-action: none;
        background: var(--color-paper);
      }
      .mermaid-modal__canvas:active {
        cursor: grabbing;
      }
      .mermaid-modal__stage {
        transform-origin: center center;
        padding: var(--space-lg);
      }
    `,
  ],
})
export class MermaidDiagramComponent implements OnDestroy {
  private readonly store = inject(StudyStoreService);
  private readonly modalDialog = viewChild<ElementRef<HTMLDialogElement>>('modalDialog');

  readonly id = input.required<string>();
  readonly code = input.required<string>();
  readonly title = input<string | null>(null);

  readonly svgHtml = signal<string>('');
  readonly renderError = signal<boolean>(false);
  readonly scale = signal<number>(1);
  readonly panX = signal<number>(0);
  readonly panY = signal<number>(0);

  private readonly prefersDarkMedia =
    typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  private readonly systemDark = signal<boolean>(this.prefersDarkMedia?.matches ?? false);
  private renderCount = 0;
  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private originPanX = 0;
  private originPanY = 0;

  readonly isDark = computed(() => {
    const mode = this.store.settings().theme;
    if (mode === 'dark') return true;
    if (mode === 'light') return false;
    return this.systemDark();
  });

  readonly zoomPct = computed(() => Math.round(this.scale() * 100));
  readonly stageTransform = computed(
    () => `translate(${this.panX()}px, ${this.panY()}px) scale(${this.scale()})`
  );

  private readonly mediaListener = (e: MediaQueryListEvent) => this.systemDark.set(e.matches);

  constructor() {
    this.prefersDarkMedia?.addEventListener('change', this.mediaListener);

    afterNextRender(() => {
      void this.renderDiagram();
    });

    effect(() => {
      // Re-render cleanly whenever code, theme mode, or accent palette changes
      const activeCode = this.code();
      const dark = this.isDark();
      const accent = this.store.settings().accent;
      if (activeCode || dark || accent) {
        void this.renderDiagram();
      }
    });

    effect((onCleanup) => {
      const dlg = this.modalDialog()?.nativeElement;
      if (!dlg) return;
      const handler = (event: MouseEvent) => this.onBackdropClick(event);
      dlg.addEventListener('click', handler);
      onCleanup(() => dlg.removeEventListener('click', handler));
    });
  }

  ngOnDestroy(): void {
    this.prefersDarkMedia?.removeEventListener('change', this.mediaListener);
  }

  private async renderDiagram(): Promise<void> {
    if (typeof document === 'undefined') return;
    const src = this.code();
    if (!src.trim()) return;
    this.renderError.set(false);
    try {
      const mermaidMod = await import('mermaid');
      const mermaid = mermaidMod.default;
      const dark = this.isDark();
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'loose',
        theme: dark ? 'dark' : 'neutral',
        fontFamily: 'Rethink Sans, system-ui, sans-serif',
      });
      this.renderCount++;
      const renderId = `mmd-${this.id().replace(/[^a-zA-Z0-9_-]/g, '')}-${this.renderCount}`;
      const { svg } = await mermaid.render(renderId, src);
      this.svgHtml.set(svg);
    } catch {
      this.renderError.set(true);
    }
  }

  openModal(): void {
    this.resetPanZoom();
    this.modalDialog()?.nativeElement.showModal();
  }

  closeModal(): void {
    this.modalDialog()?.nativeElement.close();
  }

  onDialogClose(): void {
    this.dragging = false;
  }

  onBackdropClick(event: MouseEvent): void {
    if (event.target === this.modalDialog()?.nativeElement) {
      this.closeModal();
    }
  }

  zoomBy(delta: number): void {
    this.scale.update((s) => Math.max(0.4, Math.min(3.5, Math.round((s + delta) * 100) / 100)));
  }

  resetPanZoom(): void {
    this.scale.set(1);
    this.panX.set(0);
    this.panY.set(0);
  }

  onPointerDown(event: PointerEvent): void {
    this.dragging = true;
    this.dragStartX = event.clientX;
    this.dragStartY = event.clientY;
    this.originPanX = this.panX();
    this.originPanY = this.panY();
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.dragging) return;
    this.panX.set(this.originPanX + (event.clientX - this.dragStartX));
    this.panY.set(this.originPanY + (event.clientY - this.dragStartY));
  }

  onPointerUp(): void {
    this.dragging = false;
  }

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    this.zoomBy(event.deltaY < 0 ? 0.15 : -0.15);
  }
}
