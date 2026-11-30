import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-revision-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Revision Cheat Sheet</h1>`,
})
export class RevisionPage {}
