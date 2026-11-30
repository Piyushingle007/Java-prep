import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-study-plan-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Study Plan & Coverage</h1>`,
})
export class StudyPlanPage {}
