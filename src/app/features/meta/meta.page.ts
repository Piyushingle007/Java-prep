import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, input, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ContentDataService } from '../../core/services/content-data.service';
import { ShellUiService } from '../../core/services/shell-ui.service';
import { MetaDocDetail } from '../../core/models/study.models';
import { SafeHtmlPipe } from '../../shared/pipes/safe-html.pipe';
import { CodeBlockComponent } from '../../shared/components/code-block/code-block.component';
import { MermaidDiagramComponent } from '../../shared/components/mermaid-diagram/mermaid-diagram.component';
import { IconComponent } from '../../shared/components/icon/icon.component';

@Component({
  selector: 'app-meta-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, SafeHtmlPipe, CodeBlockComponent, MermaidDiagramComponent, IconComponent],
  template: `
    @if (loading()) {
      <div class="meta-container" aria-busy="true">
        <div class="skeleton-line"></div>
        <div class="skeleton-block"></div>
      </div>
    } @else if (error()) {
      <div class="surface-card meta-error" role="alert">
        <app-icon name="alert" [size]="22" />
        <h2>Document not available</h2>
        <p>{{ error() }}</p>
        <a class="btn btn--primary" routerLink="/">Back to dashboard</a>
      </div>
    } @else if (doc(); as d) {
      <article #proseContainer class="meta-container">
        <header class="meta-header">
          <a class="meta-back" routerLink="/study-plan">
            <app-icon name="chevron-left" [size]="15" />
            <span>Study plan &amp; reference docs</span>
          </a>
          <h1>{{ d.meta.title }}</h1>
          <div class="meta-sub num">
            <span>{{ d.meta.filename }}</span>
            <span>{{ d.meta.wordCount.toLocaleString() }} words</span>
          </div>
        </header>

        <div class="meta-body">
          @for (block of d.bodyBlocks; track $index) {
            @switch (block.kind) {
              @case ('html') {
                <div class="prose-body" [innerHTML]="block.html | safeHtml"></div>
              }
              @case ('code') {
                @defer (on viewport) {
                  <app-code-block [code]="block.code" [html]="block.html" [lang]="block.lang" />
                } @placeholder {
                  <div class="skeleton-block"></div>
                }
              }
              @case ('mermaid') {
                @defer (on viewport) {
                  <app-mermaid-diagram [id]="block.id" [code]="block.code" [title]="block.title" />
                } @placeholder {
                  <div class="skeleton-block"></div>
                }
              }
            }
          }
        </div>
      </article>
    }
  `,
  styles: [
    `
      .meta-container {
        max-width: 820px;
        margin-inline: auto;
      }
      .meta-header {
        padding-bottom: var(--space-lg);
        margin-bottom: var(--space-lg);
        border-bottom: var(--rule-hair) solid var(--color-rule);
      }
      .meta-back {
        display: inline-flex;
        align-items: center;
        gap: var(--space-2xs);
        color: var(--color-muted);
        text-decoration: none;
        font-size: var(--text-sm);
        margin-bottom: var(--space-sm);
      }
      .meta-sub {
        display: flex;
        gap: var(--space-md);
        flex-wrap: wrap;
        margin-top: var(--space-xs);
        font-size: var(--text-sm);
        color: var(--color-muted);
      }
      .meta-error {
        max-width: 520px;
        margin: var(--space-xl) auto;
        padding: var(--space-xl);
        display: grid;
        gap: var(--space-sm);
      }
    `,
  ],
})
export class MetaPage {
  private readonly content = inject(ContentDataService);
  private readonly shell = inject(ShellUiService);
  private readonly router = inject(Router);

  readonly slug = input.required<string>();
  private readonly proseContainer = viewChild<ElementRef<HTMLElement>>('proseContainer');
  readonly doc = signal<MetaDocDetail | null>(null);
  readonly loading = signal<boolean>(true);
  readonly error = signal<string | null>(null);

  constructor() {
    effect(() => {
      const s = this.slug();
      if (s) void this.loadDoc(s);
    });
    effect((onCleanup) => {
      const el = this.proseContainer()?.nativeElement;
      if (!el) return;
      const handler = (event: MouseEvent) => this.onProseClick(event);
      el.addEventListener('click', handler);
      onCleanup(() => el.removeEventListener('click', handler));
    });
  }

  private async loadDoc(slug: string): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      const data = await this.content.loadMeta(slug);
      this.doc.set(data);
      this.loading.set(false);
      this.shell.setNavigationContext([
        { label: 'Dashboard', route: '/' },
        { label: data.meta.title, route: null },
      ]);
    } catch (err: unknown) {
      this.loading.set(false);
      this.error.set(err instanceof Error ? err.message : 'Unable to load reference document.');
    }
  }

  onProseClick(event: MouseEvent): void {
    const anchor = (event.target as HTMLElement | null)?.closest('a');
    if (!anchor) return;
    const internal = anchor.getAttribute('data-internal-link');
    if (internal) {
      event.preventDefault();
      void this.router.navigateByUrl(internal);
    }
  }
}
