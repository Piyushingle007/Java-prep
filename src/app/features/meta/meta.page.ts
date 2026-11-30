import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-meta-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Reference {{ slug() }}</h1>`,
})
export class MetaPage {
  readonly slug = input<string>('');
}
