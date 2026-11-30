import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-examples-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Runnable Java Examples {{ slug() }}</h1>`,
})
export class ExamplesPage {
  readonly slug = input<string>('');
}
