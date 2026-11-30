import { HeatmapDayCell } from '../../core/services/study-store.service';

export function getTimeGreeting(date = new Date()): string {
  const hr = date.getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatStudyDate(date = new Date()): string {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(date);
}

export interface HeatmapWeekColumn {
  weekIndex: number;
  label: string;
  cells: HeatmapDayCell[];
}

export function groupHeatmapWeeks(days: readonly HeatmapDayCell[]): HeatmapWeekColumn[] {
  const weeks: HeatmapWeekColumn[] = [];
  for (let i = 0; i < days.length; i += 7) {
    const slice = days.slice(i, i + 7);
    weeks.push({
      weekIndex: weeks.length,
      label: slice[0]?.label ?? '',
      cells: slice,
    });
  }
  return weeks;
}
