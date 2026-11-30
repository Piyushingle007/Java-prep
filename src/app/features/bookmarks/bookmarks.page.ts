import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-bookmarks-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Bookmarks & Weak List</h1>`,
})
export class BookmarksPage {}
