import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-module-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Module {{ moduleSlug() }}</h1>`,
})
export class ModulePage {
  readonly moduleSlug = input<string>('');
}
