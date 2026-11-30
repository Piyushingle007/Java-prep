import { ChangeDetectionStrategy, Component, output } from '@angular/core';

@Component({
  selector: 'app-search-palette',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card" role="dialog" aria-modal="true" aria-label="Search palette">
      <button type="button" class="btn" (click)="closed.emit()">Close</button>
    </div>
  `,
})
export class SearchPaletteComponent {
  readonly closed = output<void>();
}
