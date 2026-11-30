import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-note-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Guide {{ slug() }}</h1>`,
})
export class NotePage {
  readonly slug = input<string>('');
}
