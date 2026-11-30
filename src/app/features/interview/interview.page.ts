import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-interview-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Interview Flashcards</h1>`,
})
export class InterviewPage {}
