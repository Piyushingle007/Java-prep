import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<h1>Core Java Interview Studio</h1><p>Loading study dashboard.</p>`,
})
export class DashboardPage {}
